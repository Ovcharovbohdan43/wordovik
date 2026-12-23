import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { aiUsageDaily, attempt, userTenseStats } from "@/lib/db/schema";
import { MemoryKeyValueStore, WindowRateLimiter } from "@/lib/kv/memory";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import { bankItemId, importBank, type BankItem } from "./bank";
import { AppError } from "@/lib/errors";
import { FakeAnswerChecker } from "./checker";
import { closeAttemptReports, listOpenAttemptReports, reportAttempt } from "./reports";
import type { CheckResult } from "./schema";
import { checkAttempt, checkCacheKey, type CheckDeps } from "./service";

const item: BankItem = {
  tenseId: "present_perfect",
  level: "A2",
  ru: "Я уже прочитал эту книгу.",
  uk: "Я вже прочитав цю книжку.",
  accepted: ["I have already read this book."],
};
const exerciseId = bankItemId(item);

let db: Db;
let userId: string;

beforeAll(async () => {
  db = await createTestDb();
  userId = await createTestUser(db);
  await importBank(db, [item]);
});

function makeDeps(overrides: Partial<CheckDeps> = {}): CheckDeps & { checker: FakeAnswerChecker } {
  const store = new MemoryKeyValueStore();
  return {
    db,
    checker: new FakeAnswerChecker(),
    store,
    limiter: new WindowRateLimiter(store, 100, 60, "rl"),
    limits: { dailyChecksPerUser: 100, dailyBudgetUsd: 10 },
    now: () => new Date("2026-12-20T10:00:00Z"),
    ...overrides,
  } as CheckDeps & { checker: FakeAnswerChecker };
}

describe("checkAttempt", () => {
  it("accepts exact matches without calling the AI and stores the attempt", async () => {
    const deps = makeDeps();
    const out = await checkAttempt(deps, { userId, exerciseId, answer: "i've already read this book", locale: "ru" });
    expect(out).toMatchObject({ isCorrect: true, checkedBy: "exact" });
    expect(deps.checker.calls).toHaveLength(0);
    const [row] = await db.select().from(attempt).where(eq(attempt.id, out.attemptId));
    expect(row).toMatchObject({ isCorrect: true, checkedBy: "exact", tenseId: "present_perfect" });
  });

  it("calls the AI in the user's language, caches the verdict and records usage", async () => {
    const deps = makeDeps();
    const input = { userId, exerciseId, answer: "I already read this book", locale: "uk" as const };
    const first = await checkAttempt(deps, input);
    expect(first).toMatchObject({ isCorrect: false, checkedBy: "ai" });
    expect(deps.checker.calls[0]).toMatchObject({ feedbackLocale: "uk", sourceText: item.uk, targetTense: "present_perfect" });
    expect(first.feedback.errors[0]!.type).toBe("wrong_tense");

    const second = await checkAttempt(deps, { ...input, answer: "i already read this book!" });
    expect(second.checkedBy).toBe("cache");
    expect(deps.checker.calls).toHaveLength(1);

    const usage = await db.select().from(aiUsageDaily).where(eq(aiUsageDaily.userId, userId));
    expect(usage[0]).toMatchObject({ day: "2026-12-20", requests: 1, tokensIn: 100, tokensOut: 50 });
  });

  it("never shows a Ukrainian learner Russian explanations, neither fresh nor cached", async () => {
    const russian: CheckResult = {
      is_correct: false,
      used_tense: "present_perfect",
      corrected_answer: "I have already read this book.",
      summary: "Грамматическая форма выбрана верно, но есть ошибка.",
      errors: [
        { type: "spelling", fragment: "alredy", correct_form: "already", explanation: "В слове пропущена буква, это описка.", rule_tense: null, rule_section: null },
        { type: "article", fragment: "book", correct_form: "this book", explanation: "Тут потрібне слово «this».", rule_tense: null, rule_section: null },
      ],
    };
    const deps = makeDeps();
    vi.spyOn(deps.checker, "check").mockResolvedValue({ result: russian, usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 }, model: "fake" });
    const answer = "I have alredy read book";
    const fresh = await checkAttempt(deps, { userId, exerciseId, answer, locale: "uk" });
    expect(fresh.feedback.summary).toBe("");
    expect(fresh.feedback.errors.map((e) => e.explanation)).toEqual(["Помилка в написанні: замість «alredy» потрібно «already».", "Тут потрібне слово «this»."]);
    await deps.store.set(checkCacheKey(exerciseId, "uk", "i have alredy read book"), russian, 60);
    const cached = await checkAttempt(deps, { userId, exerciseId, answer, locale: "uk" });
    expect(cached).toMatchObject({ checkedBy: "cache", feedback: fresh.feedback });
    expect(deps.checker.check).toHaveBeenCalledTimes(1);
  });

  it("does not share cached feedback across feedback languages", () => {
    expect(checkCacheKey("e", "ru", "x")).not.toBe(checkCacheKey("e", "uk", "x"));
  });

  it("updates per-tense statistics", async () => {
    const [stats] = await db.select().from(userTenseStats).where(eq(userTenseStats.userId, userId));
    expect(stats!.attempts).toBeGreaterThanOrEqual(3);
    expect(stats!.correct).toBeGreaterThanOrEqual(1);
  });

  it("rejects empty and oversized answers", async () => {
    const deps = makeDeps();
    await expect(checkAttempt(deps, { userId, exerciseId, answer: "  ", locale: "ru" })).rejects.toMatchObject({
      code: "invalid_input",
    });
    await expect(
      checkAttempt(deps, { userId, exerciseId, answer: "a".repeat(501), locale: "ru" }),
    ).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("returns not_found for unknown exercises", async () => {
    await expect(
      checkAttempt(makeDeps(), { userId, exerciseId: "nope", answer: "x", locale: "ru" }),
    ).rejects.toMatchObject({ code: "not_found" });
  });

  it("enforces the per-minute rate limit before calling the AI", async () => {
    const store = new MemoryKeyValueStore();
    const deps = makeDeps({ store, limiter: new WindowRateLimiter(store, 1, 60, "rl") });
    await checkAttempt(deps, { userId, exerciseId, answer: "wrong one", locale: "ru" });
    await expect(checkAttempt(deps, { userId, exerciseId, answer: "wrong two", locale: "ru" })).rejects.toMatchObject({
      code: "rate_limited",
    });
    expect(deps.checker.calls).toHaveLength(1);
  });

  it("enforces the daily per-user quota", async () => {
    const deps = makeDeps({ limits: { dailyChecksPerUser: 1, dailyBudgetUsd: 10 } });
    await checkAttempt(deps, { userId, exerciseId, answer: "wrong a", locale: "ru" });
    await expect(checkAttempt(deps, { userId, exerciseId, answer: "wrong b", locale: "ru" })).rejects.toMatchObject({
      code: "quota_exceeded",
    });
  });

  it("gives the check back when the AI is not available", async () => {
    const deps = makeDeps({ limits: { dailyChecksPerUser: 1, dailyBudgetUsd: 10 } });
    vi.spyOn(deps.checker, "check").mockRejectedValueOnce(new AppError("ai_unavailable"));
    const input = { userId, exerciseId, answer: "wrong d", locale: "ru" as const };
    await expect(checkAttempt(deps, input)).rejects.toMatchObject({ code: "ai_unavailable" });
    expect(await checkAttempt(deps, input)).toMatchObject({ checkedBy: "ai" });
  });

  it("shows the answer to a learner who does not know it, for free, and counts it as not right", async () => {
    const deps = makeDeps();
    const out = await checkAttempt(deps, { userId, exerciseId, answer: "", locale: "ru", gaveUp: true });
    expect(out).toMatchObject({ isCorrect: false, checkedBy: "none", feedback: { corrected_answer: item.accepted[0], errors: [] } });
    expect(deps.checker.calls).toHaveLength(0);
    const [row] = await db.select().from(attempt).where(eq(attempt.id, out.attemptId));
    expect(row).toMatchObject({ answer: "", isCorrect: false, feedback: { gave_up: true } });
  });

  it("queues a verdict the learner disagrees with, once and only their own", async () => {
    const { attemptId } = await checkAttempt(makeDeps(), { userId, exerciseId, answer: "wrong e", locale: "uk" });
    await reportAttempt(db, { userId, attemptId });
    await reportAttempt(db, { userId, attemptId });
    await expect(reportAttempt(db, { userId: "someone-else", attemptId })).rejects.toMatchObject({ code: "not_found" });
    expect(await listOpenAttemptReports(db)).toMatchObject([{ attemptId, source: item.uk, answer: "wrong e", accepted: item.accepted }]);
    expect(await closeAttemptReports(db, [attemptId], "fixed")).toBe(1);
    expect(await listOpenAttemptReports(db)).toEqual([]);
  });

  it("stops AI calls when the global daily budget is spent, but exact matches still work", async () => {
    const store = new MemoryKeyValueStore();
    await store.set("budget:2026-12-20", 10_000_000, 3600);
    const deps = makeDeps({ store });
    await expect(checkAttempt(deps, { userId, exerciseId, answer: "wrong c", locale: "ru" })).rejects.toMatchObject({
      code: "budget_exceeded",
    });
    const ok = await checkAttempt(deps, { userId, exerciseId, answer: item.accepted[0]!, locale: "ru" });
    expect(ok.checkedBy).toBe("exact");
  });
});
