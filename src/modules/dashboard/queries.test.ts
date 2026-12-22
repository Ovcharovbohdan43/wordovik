import type { Db } from "@/lib/db/client";
import { attempt, userTenseStats, userWord, wordReview } from "@/lib/db/schema";
import { importWords, wordId } from "@/modules/words/list";
import { bankItemId, importBank, type BankItem } from "@/modules/translation-tenses/bank";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import {
  computeStreak,
  DAILY_GOAL,
  getDashboardData,
  masteryLevel,
  recommendTenses,
  type TenseMastery,
} from "./queries";

describe("masteryLevel", () => {
  it("classifies by attempts and accuracy", () => {
    expect(masteryLevel(0, 0)).toBe("new");
    expect(masteryLevel(5, 5)).toBe("learning");
    expect(masteryLevel(10, 7)).toBe("learning");
    expect(masteryLevel(10, 8)).toBe("mastered");
  });
});

describe("computeStreak", () => {
  it("counts consecutive days ending today", () => {
    expect(computeStreak(new Set(["2026-12-18", "2026-12-19", "2026-12-20"]), "2026-12-20")).toBe(3);
  });
  it("keeps yesterday's streak alive until the day ends", () => {
    expect(computeStreak(new Set(["2026-12-18", "2026-12-19"]), "2026-12-20")).toBe(2);
  });
  it("breaks on a gap and crosses month boundaries", () => {
    expect(computeStreak(new Set(["2026-12-17", "2026-12-19"]), "2026-12-20")).toBe(1);
    expect(computeStreak(new Set(["2026-11-30", "2026-12-01"]), "2026-12-01")).toBe(2);
    expect(computeStreak(new Set(), "2026-12-20")).toBe(0);
  });
});

describe("recommendTenses", () => {
  const t = (tenseId: string, level: TenseMastery["level"], accuracy: number | null) =>
    ({ tenseId, level, accuracy }) as TenseMastery;
  it("puts weak in-progress tenses first, then new, then mastered", () => {
    const out = recommendTenses([
      t("present_simple", "mastered", 0.9),
      t("past_simple", "learning", 0.6),
      t("future_simple", "learning", 0.3),
      t("present_perfect", "new", null),
    ]);
    expect(out).toEqual(["future_simple", "past_simple", "present_perfect"]);
  });
});

describe("getDashboardData", () => {
  const item: BankItem = { tenseId: "past_simple", level: "A1", ru: "Я пришёл.", uk: "Я прийшов.", accepted: ["I came."] };
  let db: Db;
  let userId: string;
  const now = new Date("2026-12-20T12:00:00Z");

  beforeAll(async () => {
    db = await createTestDb();
    userId = await createTestUser(db);
    await importBank(db, [item]);
    const rows = [
      ["a1", "2026-12-20T09:00:00Z", true],
      ["a2", "2026-12-20T10:00:00Z", false],
      ["a3", "2026-12-19T10:00:00Z", true],
      ["a4", "2026-12-10T10:00:00Z", true],
    ] as const;
    await db.insert(attempt).values(
      rows.map(([id, at, ok]) => ({
        id,
        userId,
        exerciseId: bankItemId(item),
        tenseId: "past_simple",
        answer: ok ? "I came." : "I come.",
        normalizedAnswer: "x",
        isCorrect: ok,
        feedbackLocale: "ru",
        checkedBy: "exact",
        createdAt: new Date(at),
      })),
    );
    await db.insert(userTenseStats).values({ userId, tenseId: "past_simple", attempts: 4, correct: 3 });
    await importWords(db, ["cat", "dog", "sun"].map((lemma) => ({ lemma, pos: "noun" as const, level: "A1" as const, example: `The ${lemma}.` })));
    const id = (lemma: string) => wordId(lemma, "noun");
    await db.insert(userWord).values([
      { userId, wordId: id("cat"), dueAt: new Date("2026-12-21T00:00:00Z"), introducedAt: new Date("2026-12-20T08:00:00Z") },
      { userId, wordId: id("dog"), dueAt: new Date("2026-12-21T00:00:00Z"), introducedAt: new Date("2026-12-20T08:05:00Z") },
      // Introduced yesterday: does not count toward today's new words.
      { userId, wordId: id("sun"), dueAt: new Date("2026-12-21T00:00:00Z"), introducedAt: new Date("2026-12-19T08:00:00Z") },
    ]);
    await db.insert(wordReview).values([
      { id: "r1", userId, wordId: id("sun"), correct: true, direction: "forward", createdAt: new Date("2026-12-20T09:00:00Z") },
      { id: "r2", userId, wordId: id("cat"), correct: false, direction: "reverse", createdAt: new Date("2026-12-20T09:01:00Z") },
      { id: "r3", userId, wordId: id("sun"), correct: true, direction: "forward", createdAt: new Date("2026-12-19T09:00:00Z") },
    ]);
  });

  it("returns an empty dashboard for a new user", async () => {
    const data = await getDashboardData(db, { userId: "nobody", locale: "ru", now });
    expect(data.totals).toEqual({ attempts: 0, correct: 0, accuracy: null });
    expect(data.streak).toBe(0);
    expect(data.week).toHaveLength(7);
    expect(data.recent).toEqual([]);
    expect(data.wordsToday).toEqual({ introduced: 0, goal: 10, reviewed: 0 });
    expect(data.recommended).toEqual(["present_simple", "present_continuous", "past_simple"]);
  });

  it("aggregates totals, today, streak, week and recent attempts", async () => {
    const data = await getDashboardData(db, { userId, locale: "uk", now });
    expect(data.totals).toEqual({ attempts: 4, correct: 3, accuracy: 0.75 });
    expect(data.today).toEqual({ attempts: 2, goal: DAILY_GOAL });
    expect(data.wordsToday).toEqual({ introduced: 2, goal: 10, reviewed: 2 });
    // The last answer to the only sentence was wrong two hours ago, so it is due again.
    expect(data.due).toMatchObject({ sentences: 1, sentenceTenses: ["past_simple"] });
    expect(data.streak).toBe(2);
    expect(data.week.map((d) => d.day)).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
    expect(data.week[6]).toEqual({ day: "2026-12-20", attempts: 2, correct: 1 });
    expect(data.week[5]).toMatchObject({ attempts: 1, correct: 1 });
    expect(data.recent[0]).toMatchObject({ id: "a2", sourceText: "Я прийшов.", isCorrect: false });
    expect(data.recent).toHaveLength(4);
    expect(data.tenses.find((t) => t.tenseId === "past_simple")).toMatchObject({ level: "learning", accuracy: 0.75 });
    expect(data.recommended[0]).toBe("past_simple");
  });
});
