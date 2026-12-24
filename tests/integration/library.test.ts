import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { userWord, word, wordTranslation } from "@/lib/db/schema";
import { MemoryKeyValueStore, WindowRateLimiter } from "@/lib/kv/memory";
import { lookupWord } from "@/modules/library/lookup";
import type { LookupResult } from "@/modules/library/types";
import { FakeTextTranslator } from "@/modules/translator/deepl";
import type { TranslatorDeps } from "@/modules/translator/service";
import { FakeWordDescriber } from "@/modules/words/describer";
import { FakeDictionaryClient } from "@/modules/words/dictionary";
import { importWords, wordId } from "@/modules/words/list";
import { addMyWord, ensureTranslations, type WordsDeps } from "@/modules/words/service";
import { FakeWordTranslator } from "@/modules/words/translator";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown, translator: null as unknown }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: async () => session.user }));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));
vi.mock("@/modules/translator/deps", () => ({ getTranslatorDeps: async () => holder.translator }));

const { POST } = await import("@/app/api/library/lookup/route");

let db: Db;
let text: FakeTextTranslator;
let translator: TranslatorDeps;
let words: WordsDeps;

function translatorDeps(answer?: string): TranslatorDeps {
  const store = new MemoryKeyValueStore();
  text = new FakeTextTranslator();
  if (answer) text.translate = async () => ({ text: answer, detected: "en" });
  return { translator: text, store, limiter: new WindowRateLimiter(store, 100, 60, "rl:t"), limits: { dailyCharsPerUser: 1000 } };
}

beforeAll(async () => {
  db = await createTestDb();
  holder.db = db;
  await createTestUser(db, "u1");
  await createTestUser(db, "u2");
  await importWords(db, [
    { lemma: "leave", pos: "verb", level: "A1", example: "I leave at six." },
    { lemma: "left", pos: "adjective", level: "A1", example: "My left hand hurts." },
    { lemma: "even", pos: "adverb", level: "A2", example: "Even he knows." },
    { lemma: "evening", pos: "noun", level: "A1", example: "Good evening." },
    { lemma: "Friday", pos: "noun", level: "A1", example: "See you on Friday." },
  ]);
  words = {
    db,
    store: new MemoryKeyValueStore(),
    translator: new FakeWordTranslator(),
    dictionary: new FakeDictionaryClient(),
    describer: new FakeWordDescriber(),
    limits: { dailyBudgetUsd: 1 },
  };
  await ensureTranslations(words, await db.select().from(word), "ru");
});

beforeEach(() => {
  translator = translatorDeps();
});

const ask = (w: string, sentence: string) => lookupWord({ db, translator }, { userId: "u1", word: w, sentence, locale: "ru" });

it("translates the word in its sentence and finds the dictionary words behind the form", async () => {
  const r = await ask("left", "He left the room.");
  expect(r.translation).toBe("[RU] left");
  expect(text.calls).toEqual([{ text: "left", target: "RU", source: "EN", context: "He left the room." }]);
  // The likelier base comes first when the context does not decide.
  translator = translatorDeps("вышел");
  expect((await ask("left", "He left the room.")).entries.map((e) => [e.lemma, e.pos, e.translations[0], e.mine])).toEqual([
    ["leave", "verb", "ru:leave", false],
    ["left", "adjective", "ru:left", false],
  ]);
});

it("puts the dictionary word that agrees with the context first", async () => {
  await db.update(wordTranslation).set({ translations: ["левый"] }).where(eq(wordTranslation.wordId, wordId("left", "adjective")));
  translator = translatorDeps("левой");
  expect((await ask("left", "Turn to your left hand.")).entries[0]).toMatchObject({ lemma: "left", pos: "adjective" });
});

it("keeps the meanings of one word in different sentences apart, and repeats free", async () => {
  await ask("light", "The light is on.");
  await ask("light", "The bag is light.");
  await ask("light", "The bag is light.");
  expect(text.calls).toHaveLength(2);
});

it("lowers a capital letter only where the sentence starts", async () => {
  await ask("Evening", "Evening came.");
  await ask("Friday", "See you on Friday.");
  expect(text.calls.map((c) => c.text)).toEqual(["evening", "Friday"]);
  expect((await ask("evening", "In the evening we read.")).entries.map((e) => e.lemma)).toEqual(["evening"]);
  expect((await ask("Fridays", "On Fridays we rest.")).entries.map((e) => e.lemma)).toEqual(["Friday"]);
});

it("still shows the dictionary when the translator is not available", async () => {
  translator = { ...translator, translator: null };
  const r = await ask("leaves", "She leaves at six.");
  expect(r).toMatchObject({ translation: null, translationError: "translator_unavailable" });
  expect(r.entries.map((e) => e.lemma)).toEqual(["leave"]);
});

it("adds exactly the chosen word, with a transcription even if the dictionary has none", async () => {
  await db.update(word).set({ phonetic: null });
  const deps: WordsDeps = { ...words, dictionary: { lookup: async () => null }, phoneticFallback: (l) => `/${l}!/` };
  const id = wordId("left", "adjective");
  expect(await addMyWord(deps, { userId: "u1", wordId: id, locale: "ru" })).toMatchObject({ id, pos: "adjective", phonetic: "/left!/", status: "new", origin: "user" });
  expect((await ask("left", "He left.")).entries.find((e) => e.id === id)?.mine).toBe(true);
  // Another learner's dictionary does not matter.
  expect((await lookupWord({ db, translator }, { userId: "u2", word: "left", sentence: "He left.", locale: "ru" })).entries.every((e) => !e.mine)).toBe(true);
  await expect(addMyWord(deps, { userId: "u1", wordId: "w_missing", locale: "ru" })).rejects.toMatchObject({ code: "not_found" });
  expect((await db.select().from(userWord)).length).toBe(1);
});

it("the API needs a signed-in learner and a word", async () => {
  holder.translator = translator;
  const post = (body: unknown) => POST(new Request("http://localhost/api/library/lookup", { method: "POST", body: JSON.stringify(body) }));
  session.user = null;
  expect((await post({ word: "left", sentence: "He left.", locale: "ru" })).status).toBe(401);
  session.user = { id: "u1" };
  expect((await post({ word: "123", sentence: "He left.", locale: "ru" })).status).toBe(400);
  expect((await post({ word: "left", locale: "ru" })).status).toBe(400);
  const res = await post({ word: "left", sentence: "He left.", locale: "ru" });
  expect(res.status).toBe(200);
  expect(((await res.json()) as LookupResult).translation).toBe("[RU] left");
});
