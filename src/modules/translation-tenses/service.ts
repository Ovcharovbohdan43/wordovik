import { createHash, randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt, exercise, userTenseStats } from "@/lib/db/schema";
import { assertWithinBudget, recordAiUsage, utcDay } from "@/lib/ai/budget";
import { ZERO_USAGE, type TokenUsage } from "@/lib/ai/pricing";
import { AppError } from "@/lib/errors";
import type { KeyValueStore, RateLimiter } from "@/lib/kv/types";
import type { Locale } from "@/i18n/locales";
import { isTenseId, type TenseId } from "@/modules/tenses/tenses";
import type { AnswerChecker } from "./checker";
import { inLearnersLanguage } from "./feedback-language";
import { matchesAccepted, MAX_ANSWER_LENGTH, normalizeAnswer } from "./normalize";
import { CHECKER_PROMPT_VERSION } from "./prompt";
import { CheckResultSchema, type CheckResult } from "./schema";

export const TRAINER_TYPE = "translation_tenses";
const CHECK_CACHE_TTL_SECONDS = 30 * 24 * 3600;
const DAY_TTL_SECONDS = 2 * 24 * 3600;

export interface CheckDeps {
  db: Db;
  checker: AnswerChecker;
  store: KeyValueStore;
  limiter: RateLimiter;
  limits: { dailyChecksPerUser: number; dailyBudgetUsd: number };
  now?: () => Date;
}

export interface CheckAttemptInput {
  userId: string;
  exerciseId: string;
  answer: string;
  locale: Locale;
  /** Mixed mode: the tense the learner named before translating. */
  guessedTense?: TenseId;
  /** The learner opened the hint with the tense. */
  hinted?: boolean;
  /** "I don't know": no answer to check, the right one is shown and the sentence comes back later. */
  gaveUp?: boolean;
}

/** `none`: the learner gave up, nothing was checked. */
export type CheckedBy = "exact" | "cache" | "ai" | "none";

export interface CheckAttemptOutput {
  attemptId: string;
  isCorrect: boolean;
  checkedBy: CheckedBy;
  feedback: CheckResult;
  /** Known right answers, so the learner can correct the sentence without another check. */
  accepted: string[];
}

export { utcDay };

export function checkCacheKey(exerciseId: string, locale: Locale, normalized: string): string {
  const hash = createHash("sha256").update(normalized).digest("hex").slice(0, 32);
  return `check:v${CHECKER_PROMPT_VERSION}:${exerciseId}:${locale}:${hash}`;
}

/**
 * Checks one answer. Order is cheapest first: exact match (free) -> shared cache
 * (free, also dedupes identical mistakes across users) -> limits -> AI.
 */
export async function checkAttempt(deps: CheckDeps, input: CheckAttemptInput): Promise<CheckAttemptOutput> {
  const now = deps.now ?? (() => new Date());
  const answer = input.gaveUp ? "" : input.answer.trim();
  if ((!answer && !input.gaveUp) || answer.length > MAX_ANSWER_LENGTH) {
    throw new AppError("invalid_input", "Answer must be 1-500 characters");
  }

  const [ex] = await deps.db
    .select()
    .from(exercise)
    .where(and(eq(exercise.id, input.exerciseId), eq(exercise.status, "approved")))
    .limit(1);
  if (!ex || !isTenseId(ex.tenseId)) throw new AppError("not_found", "Exercise not found");

  const normalized = normalizeAnswer(answer);
  const sourceText = input.locale === "uk" ? ex.sourceUk : ex.sourceRu;
  let checkedBy: CheckedBy;
  let feedback: CheckResult;
  let usage: TokenUsage = ZERO_USAGE;

  if (input.gaveUp) {
    checkedBy = "none";
    feedback = { is_correct: false, used_tense: null, corrected_answer: ex.acceptedAnswers[0] ?? "", errors: [], summary: "" };
  } else if (matchesAccepted(answer, ex.acceptedAnswers)) {
    checkedBy = "exact";
    feedback = { is_correct: true, used_tense: ex.tenseId, corrected_answer: answer, errors: [], summary: "" };
  } else {
    const cacheKey = checkCacheKey(ex.id, input.locale, normalized);
    const cached = CheckResultSchema.safeParse(await deps.store.get(cacheKey));
    if (cached.success) {
      checkedBy = "cache";
      feedback = inLearnersLanguage(cached.data, input.locale);
    } else {
      const refund = await enforceAiLimits(deps, input.userId, now());
      const task = {
        feedbackLocale: input.locale,
        targetTense: ex.tenseId,
        sourceText,
        acceptedAnswers: ex.acceptedAnswers,
        answer,
      };
      // A check that never happened does not count against the learner's day.
      const outcome = await deps.checker.check(task).catch(async (err: unknown) => {
        await refund().catch(() => {});
        throw err;
      });
      checkedBy = "ai";
      feedback = inLearnersLanguage(outcome.result, input.locale);
      usage = outcome.usage;
      await deps.store.set(cacheKey, feedback, CHECK_CACHE_TTL_SECONDS);
      await recordAiUsage(deps.db, deps.store, input.userId, outcome.model, usage, now());
    }
  }

  const attemptId = randomUUID();
  await deps.db.insert(attempt).values({
    id: attemptId,
    userId: input.userId,
    exerciseId: ex.id,
    tenseId: ex.tenseId,
    answer,
    normalizedAnswer: normalized,
    isCorrect: feedback.is_correct,
    errorTypes: feedback.errors.map((e) => e.type),
    feedback: { ...feedback, ...(input.guessedTense && { guessed_tense: input.guessedTense }), ...(input.hinted && { hinted: true }), ...(input.gaveUp && { gave_up: true }) },
    feedbackLocale: input.locale,
    checkedBy,
    tokensIn: usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens,
    tokensOut: usage.outputTokens,
  });

  await deps.db
    .insert(userTenseStats)
    .values({ userId: input.userId, tenseId: ex.tenseId, attempts: 1, correct: feedback.is_correct ? 1 : 0 })
    .onConflictDoUpdate({
      target: [userTenseStats.userId, userTenseStats.tenseId],
      set: {
        attempts: sql`${userTenseStats.attempts} + 1`,
        correct: sql`${userTenseStats.correct} + ${feedback.is_correct ? 1 : 0}`,
        lastSeenAt: sql`now()`,
      },
    });

  return { attemptId, isCorrect: feedback.is_correct, checkedBy, feedback, accepted: ex.acceptedAnswers };
}

/** Takes one check from the daily quota; the returned function gives it back. */
async function enforceAiLimits(deps: CheckDeps, userId: string, now: Date): Promise<() => Promise<unknown>> {
  const rl = await deps.limiter.limit(userId);
  if (!rl.success) throw new AppError("rate_limited", "Too many checks", { resetAt: rl.resetAt });

  await assertWithinBudget(deps.store, deps.limits.dailyBudgetUsd, now);
  const key = `quota:ai:${userId}:${utcDay(now)}`;
  const used = await deps.store.incrBy(key, 1, DAY_TTL_SECONDS);
  if (used > deps.limits.dailyChecksPerUser) throw new AppError("quota_exceeded", "Daily check limit reached");
  return () => deps.store.incrBy(key, -1, DAY_TTL_SECONDS);
}
