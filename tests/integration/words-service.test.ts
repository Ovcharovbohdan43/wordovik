import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { aiUsageDaily, userWord, word, wordTranslation } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { MemoryKeyValueStore } from "@/lib/kv/memory";
import { FakeWordDescriber } from "@/modules/words/describer";
import { FakeDictionaryClient } from "@/modules/words/dictionary";
import { importWords, pruneWords, wordId, type WordListItem } from "@/modules/words/list";
import {
  addMyWord,
  listMyWords,
  removeMyWord,
  reviewFormat,
  buildQuiz,
  buildSession,
  getUserLevel,
  getWordsOverview,
  recordReview,
  setUserLevel,
  SYSTEM_USAGE_ID,
  type WordsDeps,
} from "@/modules/words/service";
import { NEW_WORDS_PER_DAY } from "@/modules/words/srs";
import { FakeWordTranslator } from "@/modules/words/translator";
import type { SessionWord } from "@/modules/words/types";
import { createTestDb, createTestUser } from "../helpers/db";

const A1 = Array.from({ length: 14 }, (_, i): WordListItem => ({
  lemma: `a1word${i}`,
  pos: i % 2 ? "verb" : "noun",
  level: "A1",
  example: `Example ${i}.`,
}));
const B1: WordListItem[] = [{ lemma: "achieve", pos: "verb", level: "B1", example: "She achieved her goal." }];

let db: Db;
let deps: WordsDeps & { translator: FakeWordTranslator; dictionary: FakeDictionaryClient; describer: FakeWordDescriber };
let now = new Date("2026-12-20T09:00:00Z");

beforeEach(async () => {
  db = await createTestDb();
  await createTestUser(db, "u1");
  await importWords(db, [...A1, ...B1]);
  now = new Date("2026-12-20T09:00:00Z");
  deps = {
    db,
    store: new MemoryKeyValueStore(),
    translator: new FakeWordTranslator(),
    dictionary: new FakeDictionaryClient(),
    describer: new FakeWordDescriber(),
    limits: { dailyBudgetUsd: 1, dailyWordAddsPerUser: 3 },
    now: () => now,
  };
});

it("stores and reads the learner's level", async () => {
  expect(await getUserLevel(db, "u1")).toBeNull();
  await setUserLevel(db, "u1", "B1");
  expect(await getUserLevel(db, "u1")).toBe("B1");
});

it("gives new words only from the learner's level, in rank order, up to the daily limit", async () => {
  const session = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
  const intros = session.items.filter((i) => i.kind === "intro").map((i) => session.words[i.wordId]!.lemma);
  expect(intros).toEqual(A1.slice(0, NEW_WORDS_PER_DAY).map((w) => w.lemma));
  expect(Object.values(session.words).every((w) => w.level === "A1")).toBe(true);
  expect(session.newCount).toBe(NEW_WORDS_PER_DAY);

  // Each new word is introduced before it is quizzed.
  for (const id of Object.keys(session.words)) {
    const intro = session.items.findIndex((i) => i.kind === "intro" && i.wordId === id);
    const quiz = session.items.findIndex((i) => i.kind === "quiz" && i.wordId === id);
    expect(intro).toBeLessThan(quiz);
  }
});

it("enriches words once: dictionary data and translations are stored and reused", async () => {
  await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
  expect(deps.dictionary.calls).toHaveLength(NEW_WORDS_PER_DAY);
  expect(deps.translator.calls).toHaveLength(1);

  const [cat] = await db.select().from(word).where(eq(word.id, wordId("a1word0", "noun")));
  expect(cat).toMatchObject({ dictStatus: "ok", phonetic: "/a1word0/" });
  expect(await db.select().from(wordTranslation)).toHaveLength(NEW_WORDS_PER_DAY);

  const [usage] = await db.select().from(aiUsageDaily).where(eq(aiUsageDaily.userId, SYSTEM_USAGE_ID));
  expect(usage?.requests).toBe(1);

  // Another learner (same words, same locale) costs nothing new.
  await createTestUser(db, "u2");
  await buildSession(deps, { userId: "u2", locale: "ru", level: "A1" });
  expect(deps.dictionary.calls).toHaveLength(NEW_WORDS_PER_DAY);
  expect(deps.translator.calls).toHaveLength(1);

  // A new locale needs its own translation.
  await buildSession(deps, { userId: "u2", locale: "uk", level: "A1" });
  expect(deps.translator.calls).toHaveLength(2);
});

it("schedules reviews and brings due words back; counts toward the daily new-word limit", async () => {
  await setUserLevel(db, "u1", "A1");
  const first = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
  const ids = Object.keys(first.words);
  for (const [i, id] of ids.entries()) {
    const r = await recordReview(deps, { userId: "u1", wordId: id, correct: i !== 0, direction: "forward" });
    expect(r.stage).toBe(i === 0 ? 0 : 1);
  }

  // Later the same day: the missed word is due again, no new words left today.
  now = new Date("2026-12-20T09:30:00Z");
  const again = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
  expect(again.newCount).toBe(0);
  expect(again.items.map((i) => i.wordId)).toEqual([ids[0]]);
  expect(await getWordsOverview(db, "u1", "A1", now)).toMatchObject({ newLeftToday: 0, moreAvailable: true });

  // The learner may still ask for more: an extra batch beyond the daily norm (here the rest of the list).
  const extra = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1", extra: true });
  expect(extra.newCount).toBe(A1.length - NEW_WORDS_PER_DAY + B1.length);
  expect(Object.keys(extra.words)).not.toContain(ids[1]);

  // Next day: the rest are due and new words are available again.
  now = new Date("2026-12-21T10:00:00Z");
  const overview = await getWordsOverview(db, "u1", "A1", now);
  expect(overview).toMatchObject({
    dueCount: NEW_WORDS_PER_DAY,
    learningCount: NEW_WORDS_PER_DAY,
    learnedCount: 0,
    levelTotal: A1.length,
    levelSeen: NEW_WORDS_PER_DAY,
    newLeftToday: A1.length - NEW_WORDS_PER_DAY + B1.length,
    streak: 1,
    reviewedToday: 0,
    levelComplete: false,
    nextLevel: null,
  });

  // The rest of A1 runs out mid-session: the learner continues with the next level that has words.
  const tomorrow = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
  expect(tomorrow.reviewCount).toBe(NEW_WORDS_PER_DAY);
  expect(tomorrow.newCount).toBe(A1.length - NEW_WORDS_PER_DAY + B1.length);
  expect(tomorrow.levelUp).toBe("B1");
  expect(await getUserLevel(db, "u1")).toBe("A1");
  for (const item of tomorrow.items) {
    if (item.kind !== "intro") await recordReview(deps, { userId: "u1", wordId: item.wordId, correct: true, direction: "forward" });
  }
  expect(await getUserLevel(db, "u1")).toBe("B1");
  expect(await getWordsOverview(db, "u1", "A1", now)).toMatchObject({ levelComplete: true, nextLevel: "A2", newLeftToday: 0 });
  const [row] = await db.select().from(userWord).where(eq(userWord.wordId, ids[1]!));
  expect(row).toMatchObject({ stage: 2, streak: 2, reps: 2 });
});

it("rejects reviews of unknown words", async () => {
  await expect(recordReview(deps, { userId: "u1", wordId: "nope", correct: true, direction: "forward" })).rejects.toBeInstanceOf(AppError);
});

it("fails clearly when the AI budget is spent and nothing is translated yet", async () => {
  await deps.store.set("budget:2026-12-20", 5_000_000, 3600);
  await expect(buildSession(deps, { userId: "u1", locale: "ru", level: "A1" })).rejects.toMatchObject({ code: "budget_exceeded" });
});

it("returns an empty session when everything is done", async () => {
  const session = await buildSession(deps, { userId: "u1", locale: "ru", level: "C1" });
  expect(session).toEqual({ words: {}, items: [], newCount: 0, reviewCount: 0, levelUp: null });
});

describe("buildQuiz", () => {
  const target: SessionWord = {
    id: "t", lemma: "cat", pos: "noun", level: "A1", phonetic: null, audioUrl: null, audioLicense: null, audioSourceUrl: null,
    example: "", translations: ["кошка", "кот"], exampleTranslation: "",
  };
  const pool = [
    { id: "t", pos: "noun", lemma: "cat", translation: "кошка" },
    { id: "a", pos: "noun", lemma: "dog", translation: "собака" },
    { id: "b", pos: "verb", lemma: "run", translation: "бегать" },
    { id: "c", pos: "noun", lemma: "tomcat", translation: "кот" },
    { id: "d", pos: "noun", lemma: "house", translation: "дом" },
    { id: "e", pos: "noun", lemma: "tree", translation: "дерево" },
  ];

  it("offers four distinct options with the right answer, never another valid translation, same part of speech first", () => {
    const quiz = buildQuiz(target, "forward", pool);
    expect(quiz.options).toHaveLength(4);
    expect(new Set(quiz.options).size).toBe(4);
    expect(quiz.options[quiz.answer]).toBe("кошка");
    expect(quiz.options).not.toContain("кот");
    expect(quiz.options).not.toContain("бегать");
  });

  it("asks for the English word in reverse mode", () => {
    const quiz = buildQuiz(target, "reverse", pool);
    expect(quiz.options[quiz.answer]).toBe("cat");
    expect(quiz.options.every((o) => /^[a-z]+$/.test(o))).toBe(true);
  });
});

describe("review formats", () => {
  it("moves from recognition to typing the word as a word survives longer intervals", () => {
    expect(reviewFormat(0, () => 0)).toBe("forward");
    expect(reviewFormat(1, () => 0)).toBe("forward");
    expect(reviewFormat(2, () => 0.2)).toBe("reverse");
    expect(reviewFormat(2, () => 0.7)).toBe("forward");
    expect(reviewFormat(3, () => 0.1)).toBe("typed");
    expect(reviewFormat(5, () => 0.6)).toBe("reverse");
    expect(reviewFormat(7, () => 0.9)).toBe("forward");
  });

  it("asks to type well-known words when they come back", async () => {
    const first = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
    const id = Object.keys(first.words)[0]!;
    await recordReview(deps, { userId: "u1", wordId: id, correct: true, direction: "forward" });
    await db.update(userWord).set({ stage: 4, reps: 4, dueAt: now }).where(eq(userWord.wordId, id));
    const session = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" }, () => 0.1);
    expect(session.items).toContainEqual({ kind: "typed", wordId: id });
  });
});

describe("the learner's own dictionary", () => {
  it("reuses a word from the lists, case-insensitively", async () => {
    const added = await addMyWord(deps, { userId: "u1", text: "  ACHIEVE ", locale: "ru" });
    expect(added).toMatchObject({ lemma: "achieve", level: "B1", origin: "user", status: "new", translations: ["ru:achieve"] });
    expect(deps.describer.calls).toHaveLength(0);
  });

  it("describes an unknown word with the AI, keeps it private and teaches it like a new word", async () => {
    const added = await addMyWord(deps, { userId: "u1", text: "Serendipity", locale: "ru" });
    expect(added).toMatchObject({ lemma: "serendipity", pos: "noun", level: "B1", status: "new", phonetic: "/serendipity/" });
    expect(deps.describer.calls).toEqual(["Serendipity"]);
    const [row] = await db.select().from(word).where(eq(word.id, added.id));
    expect(row).toMatchObject({ source: "user", example: "This is a serendipity." });
    const [usage] = await db.select().from(aiUsageDaily).where(eq(aiUsageDaily.userId, SYSTEM_USAGE_ID));
    expect(usage?.requests).toBeGreaterThanOrEqual(1);

    // Taught first as an intro and does not eat into the daily new-word limit.
    const session = await buildSession(deps, { userId: "u1", locale: "ru", level: "B1" });
    expect(session.items[0]).toEqual({ kind: "intro", wordId: added.id });
    expect(session.newCount).toBe(1 + B1.length);

    // Another learner at the same level never gets it as a new word.
    await createTestUser(db, "u2");
    const other = await buildSession(deps, { userId: "u2", locale: "ru", level: "B1" });
    expect(Object.keys(other.words)).not.toContain(added.id);
  });

  it("refuses gibberish and input that is not a word", async () => {
    await expect(addMyWord(deps, { userId: "u1", text: "zzqx", locale: "ru" })).rejects.toMatchObject({ code: "unknown_word" });
    await expect(addMyWord(deps, { userId: "u1", text: "привет", locale: "ru" })).rejects.toMatchObject({ code: "invalid_input" });
    await expect(addMyWord(deps, { userId: "u1", text: "1234", locale: "ru" })).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("limits additions per day", async () => {
    for (const w of ["achieve", "kettle", "lantern"]) await addMyWord(deps, { userId: "u1", text: w, locale: "ru" });
    await expect(addMyWord(deps, { userId: "u1", text: "meadow", locale: "ru" })).rejects.toMatchObject({ code: "quota_exceeded" });
  });

  it("fails without a describer for words outside the lists", async () => {
    const { describer: _unused, ...noDescriber } = deps;
    await expect(addMyWord(noDescriber, { userId: "u1", text: "kettle", locale: "ru" })).rejects.toMatchObject({ code: "ai_unavailable" });
  });

  it("lists every word the learner studies with its status and removes words", async () => {
    const first = await buildSession(deps, { userId: "u1", locale: "ru", level: "A1" });
    const [a, b, c] = Object.keys(first.words);
    // A word joins the dictionary once it is first answered.
    for (const id of [a, b]) await recordReview(deps, { userId: "u1", wordId: id!, correct: true, direction: "forward" });
    await db.update(userWord).set({ stage: 5, reps: 6 }).where(eq(userWord.wordId, b!));
    now = new Date("2026-12-20T10:00:00Z");
    await addMyWord(deps, { userId: "u1", text: "kettle", locale: "ru" });

    const list = await listMyWords(db, "u1", "ru");
    expect(list).toHaveLength(3);
    expect(list.find((w) => w.id === a)).toMatchObject({ status: "learning", origin: "level" });
    expect(list.find((w) => w.id === b)).toMatchObject({ status: "learned" });
    expect(list[0]).toMatchObject({ lemma: "kettle", status: "new", origin: "user" });
    expect(list.map((w) => w.id)).not.toContain(c);

    await removeMyWord(db, "u1", a!);
    expect((await listMyWords(db, "u1", "ru")).map((w) => w.id)).not.toContain(a);
  });
});

it("counts the database's words live, so new dictionaries show up, and leaves learners' own words out", async () => {
  const before = await getWordsOverview(db, "u1", "A1", now);
  expect(before).toMatchObject({ totalWords: A1.length + B1.length, myWordsCount: 0 });
  expect(before.wordsByLevel).toEqual({ A1: A1.length, A2: 0, B1: B1.length, B2: 0, C1: 0 });

  await importWords(db, [{ lemma: "meadow", pos: "noun", level: "B2", example: "Cows graze in the meadow." }]);
  await addMyWord(deps, { userId: "u1", text: "kettle", locale: "ru" });
  const after = await getWordsOverview(db, "u1", "A1", now);
  expect(after.totalWords).toBe(A1.length + B1.length + 1);
  expect(after.wordsByLevel.B2).toBe(1);
  expect(after.myWordsCount).toBe(1);
});

it("drops a word's translations when its example changes, and keeps them when it does not", async () => {
  const achieve = wordId("achieve", "verb");
  const cat = wordId(A1[0]!.lemma, A1[0]!.pos);
  for (const id of [achieve, cat]) {
    await db.insert(wordTranslation).values({ wordId: id, locale: "ru", translations: ["x"], exampleTranslation: "Пример.", model: "m" });
  }
  await importWords(db, [...A1, { ...B1[0]!, example: "They achieved a lot this year." }]);
  expect(await db.select().from(wordTranslation).where(eq(wordTranslation.wordId, achieve))).toHaveLength(0);
  expect(await db.select().from(wordTranslation).where(eq(wordTranslation.wordId, cat))).toHaveLength(1);
  const [row] = await db.select({ example: word.example }).from(word).where(eq(word.id, achieve));
  expect(row!.example).toBe("They achieved a lot this year.");
});

it("prunes list words dropped from the sources but keeps learners' own words", async () => {
  await addMyWord(deps, { userId: "u1", text: "kettle", locale: "ru" });
  const kept = A1.slice(0, 10);
  expect(await pruneWords(db, kept, { dryRun: true })).toHaveLength(A1.length - 10 + B1.length);
  expect(await db.select().from(word)).toHaveLength(A1.length + B1.length + 1);

  const removed = await pruneWords(db, kept);
  expect(removed).toContain("achieve");
  const left = await db.select({ lemma: word.lemma }).from(word);
  expect(left.map((w) => w.lemma).sort()).toEqual([...kept.map((w) => w.lemma), "kettle"].sort());
});
