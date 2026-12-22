import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { aiUsageDaily, attempt, exercise, user, userWord, word, wordReview } from "@/lib/db/schema";
import { MemoryKeyValueStore } from "@/lib/kv/memory";
import { collectWeekStats } from "@/modules/reports/stats";
import { generateWeeklyReport, getReport, getReportStatus, listReports, writeReport, type ReportsDeps } from "@/modules/reports/service";
import { FakeReportWriter } from "@/modules/reports/writer";
import { createTestDb, createTestUser } from "../helpers/db";

// Report for the week 2026-12-07..13 becomes available from Monday 2026-12-14.
const NOW = new Date("2026-12-16T10:00:00Z");
let db: Db;
let n = 0;

async function answer(userId: string, at: string, tenseId: string, isCorrect: boolean, errorTypes: string[] = []) {
  n++;
  await db.insert(attempt).values({
    id: `a${n}`,
    userId,
    exerciseId: tenseId === "past_simple" ? "ex-ps" : "ex-pp",
    tenseId,
    answer: `answer ${n}`,
    normalizedAnswer: `answer ${n}`,
    isCorrect,
    errorTypes,
    feedbackLocale: "ru",
    checkedBy: "ai",
    createdAt: new Date(at),
  });
}

const deps = (over: Partial<ReportsDeps> = {}): ReportsDeps & { writer: FakeReportWriter } => ({
  db,
  store: new MemoryKeyValueStore(),
  writer: new FakeReportWriter(),
  access: { weekly_report: "all" },
  limits: { dailyBudgetUsd: 1 },
  ...over,
}) as ReportsDeps & { writer: FakeReportWriter };

beforeAll(async () => {
  db = await createTestDb();
  await createTestUser(db, "u1");
  await createTestUser(db, "quiet");
  await db.update(user).set({ englishLevel: "B1" }).where(eq(user.id, "u1"));
  const ex = { type: "translation_tenses", level: "A2", acceptedAnswers: ["x"] };
  await db.insert(exercise).values([
    { ...ex, id: "ex-ps", tenseId: "past_simple", sourceRu: "Я пришёл.", sourceUk: "Я прийшов." },
    { ...ex, id: "ex-pp", tenseId: "present_perfect", sourceRu: "Я уже поел.", sourceUk: "Я вже поїв." },
  ]);
  // Reported week: Mon, Tue, Thu.
  for (let i = 0; i < 4; i++) await answer("u1", "2026-12-07T09:00:00Z", "past_simple", true);
  await answer("u1", "2026-12-08T09:00:00Z", "past_simple", false, ["verb_form"]);
  await answer("u1", "2026-12-08T10:00:00Z", "present_perfect", false, ["auxiliary", "auxiliary", "made_up"]);
  await answer("u1", "2026-12-10T10:00:00Z", "present_perfect", false, ["other"]);
  await answer("u1", "2026-12-10T11:00:00Z", "present_perfect", true);
  // Previous week and the current week must not leak in.
  await answer("u1", "2026-12-03T09:00:00Z", "past_simple", false);
  await answer("u1", "2026-12-15T09:00:00Z", "past_simple", true);
  await answer("quiet", "2026-12-08T09:00:00Z", "past_simple", true);

  await db.insert(word).values({ id: "w1", lemma: "cat", pos: "noun", level: "A1", rank: 1, example: "A cat." });
  await db.insert(userWord).values({
    userId: "u1", wordId: "w1", stage: 4, dueAt: new Date("2026-12-20T00:00:00Z"),
    introducedAt: new Date("2026-12-07T08:00:00Z"), lastReviewedAt: new Date("2026-12-13T20:00:00Z"), reps: 3,
  });
  for (const [i, day] of ["07", "07", "13"].entries()) {
    await db.insert(wordReview).values({ id: `r${i}`, userId: "u1", wordId: "w1", correct: i !== 1, direction: "forward", createdAt: new Date(`2026-12-${day}T21:00:00Z`) });
  }
});

it("collects only the reported week", async () => {
  const s = await collectWeekStats(db, "u1", { start: "2026-12-07", end: "2026-12-13" }, "uk");
  expect(s).toMatchObject({ answers: 8, correct: 5, previous: { answers: 1, correct: 0 }, activeDays: 4, bestRun: 2, level: "B1" });
  expect(s.days.map((d) => d.answers + d.reviews)).toEqual([6, 2, 0, 2, 0, 0, 1]);
  expect(s.tenses).toEqual([
    { tenseId: "past_simple", name: "Past Simple", attempts: 5, correct: 4 },
    { tenseId: "present_perfect", name: "Present Perfect", attempts: 3, correct: 1 },
  ]);
  // Counted once per answer, unknown kinds dropped, "other" last.
  expect(s.mistakes).toEqual([
    { type: "auxiliary", count: 1 },
    { type: "verb_form", count: 1 },
    { type: "other", count: 1 },
  ]);
  expect(s.mistakeExamples[0]).toMatchObject({ source: "Я вже поїв.", tenseId: "present_perfect" });
  expect(s.words).toEqual({ reviews: 3, correct: 2, introduced: 1, strong: 1 });
});

it("offers the report only with enough activity and writes it once", async () => {
  const d = deps();
  expect(await getReportStatus(d, "quiet", NOW)).toMatchObject({ available: false, ready: false });
  await expect(generateWeeklyReport(d, { userId: "quiet", locale: "ru", now: NOW })).rejects.toMatchObject({ code: "not_eligible" });

  expect(await getReportStatus(d, "u1", NOW)).toEqual({ weekStart: "2026-12-07", weekEnd: "2026-12-13", available: true, ready: false, access: true });
  const first = await generateWeeklyReport(d, { userId: "u1", locale: "ru", now: NOW });
  expect(first).toMatchObject({ weekStart: "2026-12-07", weekEnd: "2026-12-13", locale: "ru" });
  expect(first.content.weaknesses[0]!.title).toBe("Present Perfect");
  expect(first.stats.answers).toBe(8);

  const again = await generateWeeklyReport(d, { userId: "u1", locale: "uk", now: NOW });
  expect(again.id).toBe(first.id);
  expect(d.writer.calls).toBe(1);
  expect((await getReportStatus(d, "u1", NOW)).ready).toBe(true);
  expect(await listReports(db, "u1")).toEqual([{ weekStart: "2026-12-07", headline: first.content.headline }]);
  expect(await getReport(db, "quiet", "2026-12-07")).toBeNull();

  const [usage] = await db.select().from(aiUsageDaily).where(eq(aiUsageDaily.userId, "u1"));
  expect(usage).toMatchObject({ requests: 1, tokensOut: 400 });
});

it("respects the Pro policy, the budget and parallel clicks", async () => {
  await createTestUser(db, "u2");
  for (let i = 0; i < 10; i++) await answer("u2", "2026-12-09T09:00:00Z", "past_simple", true);

  const closed = deps({ access: { weekly_report: "pro" } });
  expect((await getReportStatus(closed, "u2", NOW)).access).toBe(false);
  await expect(generateWeeklyReport(closed, { userId: "u2", locale: "ru", now: NOW })).rejects.toMatchObject({ code: "pro_required" });
  await db.update(user).set({ plan: "pro" }).where(eq(user.id, "u2"));
  expect((await getReportStatus(closed, "u2", NOW)).access).toBe(true);

  const broke = deps();
  await broke.store.incrBy("budget:2026-12-16", 5_000_000, 60);
  await expect(generateWeeklyReport(broke, { userId: "u2", locale: "ru", now: NOW })).rejects.toMatchObject({ code: "budget_exceeded" });
  // A click while the report is being written does not pay twice.
  const d = deps();
  await d.store.incrBy("lock:report:u2:2026-12-07", 1, 60);
  await expect(generateWeeklyReport(d, { userId: "u2", locale: "ru", now: NOW })).rejects.toMatchObject({ code: "rate_limited" });
  expect(broke.writer.calls + d.writer.calls).toBe(0);
  // The lock is released after the budget failure, so a retry works once money is available.
  await broke.store.set("budget:2026-12-16", 0, 60);
  await generateWeeklyReport(broke, { userId: "u2", locale: "ru", now: NOW });
  expect(broke.writer.calls).toBe(1);
  expect((await getReportStatus(d, "u2", NOW)).ready).toBe(true);
});

it("the preview writer replaces a week's report, the normal path keeps the first one", async () => {
  const week = { start: "2026-12-14", end: "2026-12-20" };
  const stats = await collectWeekStats(db, "u1", week, "ru");
  const d = deps();
  const first = await writeReport(d, { userId: "u1", locale: "ru", stats, now: NOW });
  const kept = await writeReport(d, { userId: "u1", locale: "uk", stats: { ...stats, answers: 99 }, now: NOW });
  expect(kept.stats.answers).toBe(first.stats.answers);
  const replaced = await writeReport(d, { userId: "u1", locale: "uk", stats: { ...stats, answers: 99 }, now: NOW, replace: true });
  expect(replaced).toMatchObject({ locale: "uk", stats: { answers: 99 } });
  expect(d.writer.calls).toBe(3);
});
