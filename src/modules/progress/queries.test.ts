import type { Db } from "@/lib/db/client";
import { attempt, topicTest, userTenseStats, userWord, wordReview } from "@/lib/db/schema";
import { bankItemId, importBank, type BankItem } from "@/modules/translation-tenses/bank";
import { importWords, wordId } from "@/modules/words/list";
import { setUserLevel } from "@/modules/words/service";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import { computeRecords, getProgressData, HEATMAP_WEEKS, heatmapStart, longestStreak } from "./queries";

describe("calendar helpers", () => {
  it("starts the heatmap on a Monday, whole weeks back", () => {
    // 2026-12-20 is a Sunday.
    expect(heatmapStart("2026-12-20", 2)).toBe("2026-12-07");
    expect(heatmapStart("2026-12-21", 1)).toBe("2026-12-21");
    expect(new Date(`${heatmapStart("2026-12-23")}T00:00:00Z`).getUTCDay()).toBe(1);
  });

  it("finds the longest run of days, across months and with gaps", () => {
    expect(longestStreak([])).toBe(0);
    expect(longestStreak(["2026-11-29", "2026-11-30", "2026-12-01", "2026-12-05", "2026-12-06"])).toBe(3);
    expect(longestStreak(["2026-12-06", "2026-12-05", "2026-12-05"])).toBe(2);
  });

  it("combines exercises and word reviews into records", () => {
    const r = computeRecords(
      new Map([["2026-12-01", 3], ["2026-12-02", 1]]),
      new Map([["2026-12-02", 5], ["2026-12-04", 2]]),
    );
    expect(r).toEqual({ longestStreak: 2, activeDays: 3, bestDay: { day: "2026-12-02", count: 6 }, answers: 4, reviews: 7 });
    expect(computeRecords(new Map(), new Map()).bestDay).toBeNull();
  });
});

describe("getProgressData", () => {
  const item: BankItem = { tenseId: "past_simple", level: "A1", ru: "Я пришёл.", uk: "Я прийшов.", accepted: ["I came."] };
  const now = new Date("2026-12-20T12:00:00Z");
  let db: Db;
  let userId: string;

  beforeAll(async () => {
    db = await createTestDb();
    userId = await createTestUser(db);
    await importBank(db, [item]);
    const rows = [
      ["a1", "2026-12-20T09:00:00Z", true, []],
      ["a2", "2026-12-20T10:00:00Z", false, ["wrong_tense", "article"]],
      ["a3", "2026-12-19T10:00:00Z", false, ["wrong_tense", "wrong_tense", "bogus", "other"]],
      ["a4", "2025-01-10T10:00:00Z", true, []],
    ] as const;
    await db.insert(attempt).values(
      rows.map(([id, at, ok, types]) => ({
        id, userId, exerciseId: bankItemId(item), tenseId: "past_simple", answer: "x", normalizedAnswer: "x",
        isCorrect: ok, errorTypes: [...types], feedbackLocale: "ru", checkedBy: "exact", createdAt: new Date(at),
      })),
    );
    await db.insert(userTenseStats).values({ userId, tenseId: "past_simple", attempts: 12, correct: 11 });

    await importWords(db, [
      { lemma: "cat", pos: "noun", level: "A1", example: "A cat." },
      { lemma: "dog", pos: "noun", level: "A1", example: "A dog." },
      { lemma: "achieve", pos: "verb", level: "B1", example: "We achieve." },
    ]);
    await setUserLevel(db, userId, "A1");
    const cat = wordId("cat", "noun");
    const dog = wordId("dog", "noun");
    await db.insert(userWord).values([
      { userId, wordId: cat, stage: 6, reps: 7, dueAt: now },
      { userId, wordId: dog, stage: 2, reps: 2, dueAt: now },
    ]);
    await db.insert(wordReview).values([
      { id: "r1", userId, wordId: cat, correct: true, direction: "forward", createdAt: new Date("2026-12-18T08:00:00Z") },
      { id: "r2", userId, wordId: dog, correct: true, direction: "typed", createdAt: new Date("2026-12-19T08:00:00Z") },
    ]);
  });

  it("is empty but complete for a new learner", async () => {
    const data = await getProgressData(db, { userId: "nobody", now });
    expect(data.heatmap).toHaveLength((HEATMAP_WEEKS - 1) * 7 + 7);
    expect(data.heatmap.every((d) => d.answers + d.reviews === 0)).toBe(true);
    expect(data.records).toEqual({ longestStreak: 0, activeDays: 0, bestDay: null, answers: 0, reviews: 0 });
    expect(data.mistakes).toEqual([]);
    expect(data.memory).toEqual({ fresh: 0, growing: 0, strong: 0, lasting: 0 });
    expect(data.tenses).toHaveLength(12);
    expect(data.wordLevel).toBeNull();
  });

  it("builds the calendar, records, tense map, mistakes and word memory", async () => {
    const data = await getProgressData(db, { userId, now });
    expect(data.today).toBe("2026-12-20");
    expect(data.heatmap.at(-1)).toEqual({ day: "2026-12-20", answers: 2, reviews: 0 });
    expect(data.heatmap.find((d) => d.day === "2026-12-19")).toEqual({ day: "2026-12-19", answers: 1, reviews: 1 });
    // The old attempt is outside the calendar but counts for records.
    expect(data.heatmap.some((d) => d.day === "2025-01-10")).toBe(false);
    expect(data.records).toEqual({ longestStreak: 3, activeDays: 4, bestDay: { day: "2026-12-20", count: 2 }, answers: 4, reviews: 2 });

    expect(data.tenses.find((t) => t.tenseId === "past_simple")).toMatchObject({ group: "past", aspect: "simple", level: "learning" });
    await db.insert(topicTest).values({ id: "t1", userId, pageId: "past_simple", locale: "ru", questions: [], passed: true });
    const after = await getProgressData(db, { userId, now });
    expect(after.tenses.find((t) => t.tenseId === "past_simple")).toMatchObject({ level: "mastered" });
    // A type counts once per answer; unknown types are ignored; "other" is never on top.
    expect(data.mistakes).toEqual([{ type: "wrong_tense", count: 2 }, { type: "article", count: 1 }, { type: "other", count: 1 }]);
    expect(data.mistakesFrom).toBe(2);

    expect(data.memory).toEqual({ fresh: 0, growing: 1, strong: 0, lasting: 1 });
    expect(data.levels.find((l) => l.level === "A1")).toEqual({ level: "A1", total: 2, seen: 2, learned: 1 });
    expect(data.levels.find((l) => l.level === "B1")).toEqual({ level: "B1", total: 1, seen: 0, learned: 0 });
    expect(data.wordLevel).toBe("A1");
  });
});
