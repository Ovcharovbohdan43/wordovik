import { NextRequest } from "next/server";
import type { Db } from "@/lib/db/client";
import { MemoryKeyValueStore } from "@/lib/kv/memory";
import { FakeWordDescriber } from "@/modules/words/describer";
import { FakeDictionaryClient } from "@/modules/words/dictionary";
import { importWords } from "@/modules/words/list";
import { FakeWordTranslator } from "@/modules/words/translator";
import type { WordSessionData } from "@/modules/words/types";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@/lib/auth/server", () => ({
  getSessionUser: async () => (session.user ? { ...session.user, email: "a@b.c", name: "A", uiLocale: "ru" } : null),
}));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));
vi.mock("@/modules/words/deps", () => ({
  getWordsDeps: async () => ({
    db: holder.db,
    store: new MemoryKeyValueStore(),
    translator: new FakeWordTranslator(),
    dictionary: new FakeDictionaryClient(),
    describer: new FakeWordDescriber(),
    limits: { dailyBudgetUsd: 1 },
  }),
}));

const { GET } = await import("@/app/api/words/session/route");
const { POST: review } = await import("@/app/api/words/review/route");
const { POST: level } = await import("@/app/api/words/level/route");
const my = await import("@/app/api/words/my/route");
const { DELETE: removeWord } = await import("@/app/api/words/my/[id]/route");
const { POST: report } = await import("@/app/api/words/report/route");

beforeAll(async () => {
  const db: Db = await createTestDb();
  holder.db = db;
  await createTestUser(db, "u1");
  await importWords(db, [
    { lemma: "cat", pos: "noun", level: "A1", example: "The cat sleeps." },
    { lemma: "dog", pos: "noun", level: "A1", example: "The dog runs." },
  ]);
});

const json = (url: string, body: unknown) =>
  new Request(url, { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const getSession = () => GET(new NextRequest("http://localhost/api/words/session?locale=ru"));

it("requires a signed-in user", async () => {
  session.user = null;
  expect((await getSession()).status).toBe(401);
  expect((await level(json("http://localhost/api/words/level", { level: "A1" }))).status).toBe(401);
  expect((await review(json("http://localhost/api/words/review", { wordId: "x", correct: true, direction: "forward" }))).status).toBe(401);
});

it("asks for a level first, then serves a session and accepts reviews", async () => {
  session.user = { id: "u1" };
  expect((await getSession()).status).toBe(400);

  expect((await level(json("http://localhost/api/words/level", { level: "Z9" }))).status).toBe(400);
  expect((await level(json("http://localhost/api/words/level", { level: "A1" }))).status).toBe(200);

  const res = await getSession();
  expect(res.status).toBe(200);
  const data = (await res.json()) as WordSessionData;
  expect(data.newCount).toBe(2);
  const first = Object.values(data.words)[0]!;
  expect(first.translations[0]).toBe(`ru:${first.lemma}`);

  const r = await review(json("http://localhost/api/words/review", { wordId: first.id, correct: true, direction: "forward" }));
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ stage: 1, learned: false });

  expect((await review(json("http://localhost/api/words/review", { wordId: "missing", correct: true, direction: "forward" }))).status).toBe(404);
});

it("manages the learner's own dictionary", async () => {
  session.user = null;
  expect((await my.GET(new NextRequest("http://localhost/api/words/my?locale=ru"))).status).toBe(401);
  expect((await my.POST(json("http://localhost/api/words/my", { text: "kettle", locale: "ru" }))).status).toBe(401);
  const ctx = { params: Promise.resolve({ id: "x" }) };
  expect((await removeWord(new Request("http://localhost/api/words/my/x", { method: "DELETE" }), ctx)).status).toBe(401);

  session.user = { id: "u1" };
  const created = await my.POST(json("http://localhost/api/words/my", { text: "kettle", locale: "ru" }));
  expect(created.status).toBe(201);
  const added = (await created.json()) as { id: string; lemma: string };
  expect(added.lemma).toBe("kettle");

  const notWord = await my.POST(json("http://localhost/api/words/my", { text: "zzz", locale: "ru" }));
  expect(notWord.status).toBe(422);
  expect(await notWord.json()).toMatchObject({ error: "unknown_word" });
  expect((await my.POST(json("http://localhost/api/words/my", { text: "", locale: "ru" }))).status).toBe(400);

  const list = (await (await my.GET(new NextRequest("http://localhost/api/words/my?locale=ru"))).json()) as Array<{ id: string }>;
  expect(list.map((w) => w.id)).toContain(added.id);

  const del = await removeWord(new Request(`http://localhost/api/words/my/${added.id}`, { method: "DELETE" }), {
    params: Promise.resolve({ id: added.id }),
  });
  expect(del.status).toBe(204);
  const after = (await (await my.GET(new NextRequest("http://localhost/api/words/my?locale=ru"))).json()) as Array<{ id: string }>;
  expect(after.map((w) => w.id)).not.toContain(added.id);
});

it("accepts typed reviews", async () => {
  session.user = { id: "u1" };
  const data = (await (await getSession()).json()) as WordSessionData;
  const id = Object.keys(data.words)[0];
  if (!id) return;
  const res = await review(json("http://localhost/api/words/review", { wordId: id, correct: true, direction: "typed" }));
  expect(res.status).toBe(200);
});

it("accepts reports about word cards, one per learner, word and language, and queues them for review", async () => {
  const { wordId } = await import("@/modules/words/list");
  const { closeWordReports, listOpenWordReports } = await import("@/modules/words/reports");
  const url = "http://localhost/api/words/report";
  const cat = wordId("cat", "noun");

  session.user = null;
  expect((await report(json(url, { wordId: cat, locale: "ru", reason: "translation" }))).status).toBe(401);

  session.user = { id: "u1" };
  expect((await report(json(url, { wordId: cat, locale: "ru", reason: "nonsense" }))).status).toBe(400);
  expect((await report(json(url, { wordId: "w_missing", locale: "ru", reason: "other" }))).status).toBe(404);
  expect((await report(json(url, { wordId: cat, locale: "ru", reason: "translation" }))).status).toBe(200);
  expect((await report(json(url, { wordId: cat, locale: "ru", reason: "example", comment: "  Не та фраза  " }))).status).toBe(200);
  expect((await report(json(url, { wordId: cat, locale: "uk", reason: "audio" }))).status).toBe(200);

  const open = await listOpenWordReports(holder.db as Db);
  expect(open).toHaveLength(2);
  expect(open.find((r) => r.locale === "ru")).toMatchObject({ lemma: "cat", reason: "example", comment: "Не та фраза", example: "The cat sleeps." });

  expect(await closeWordReports(holder.db as Db, open.map((r) => r.id), "fixed")).toBe(2);
  expect(await listOpenWordReports(holder.db as Db)).toHaveLength(0);
});
