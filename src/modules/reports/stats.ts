import { and, desc, eq, gte, lt, ne, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { timestamptz } from "@/lib/db/sql";
import { attempt, exercise, user, userWord, wordReview } from "@/lib/db/schema";
import type { Locale } from "@/i18n/locales";
import { longestStreak } from "@/modules/progress/queries";
import { getTense, isTenseId, type TenseId } from "@/modules/tenses/tenses";
import { ERROR_TYPES, type ErrorType } from "@/modules/translation-tenses/schema";
import { LEARNED_STAGE } from "@/modules/words/srs";
import type { WeekStats } from "./types";
import { addDays, type ReportWeek } from "./week";

/** Answers plus word reviews needed for a report: below this there is nothing honest to say. */
export const MIN_WEEK_ACTIVITY = 10;
const EXAMPLE_LIMIT = 6;

const bounds = (week: ReportWeek) => ({
  from: timestamptz(new Date(`${week.start}T00:00:00Z`)),
  to: timestamptz(new Date(`${addDays(week.end, 1)}T00:00:00Z`)),
});

/** Cheap check for the notification: answers + reviews in the week. */
export async function weekActivity(db: Db, userId: string, week: ReportWeek): Promise<number> {
  const { from, to } = bounds(week);
  const [[a], [r]] = await Promise.all([
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(attempt)
      .where(and(eq(attempt.userId, userId), gte(attempt.createdAt, from), lt(attempt.createdAt, to))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(wordReview)
      .where(and(eq(wordReview.userId, userId), gte(wordReview.createdAt, from), lt(wordReview.createdAt, to))),
  ]);
  return (a?.n ?? 0) + (r?.n ?? 0);
}

export async function collectWeekStats(db: Db, userId: string, week: ReportWeek, locale: Locale): Promise<WeekStats> {
  const { from, to } = bounds(week);
  const prev = bounds({ start: addDays(week.start, -7), end: addDays(week.end, -7) });
  const mineAttempts = eq(attempt.userId, userId);
  const inWeek = and(mineAttempts, gte(attempt.createdAt, from), lt(attempt.createdAt, to));
  const attemptDay = sql<string>`to_char(${attempt.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  const reviewDay = sql<string>`to_char(${wordReview.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  const reviewsInWeek = and(eq(wordReview.userId, userId), gte(wordReview.createdAt, from), lt(wordReview.createdAt, to));
  const count = sql<number>`count(*)::int`;
  const correct = sql<number>`count(*) filter (where ${attempt.isCorrect})::int`;

  const [answerDays, reviewDays, tenseRows, [previous], wrong, [words], [introduced], [profile]] = await Promise.all([
    db.select({ day: attemptDay, n: count, c: correct }).from(attempt).where(inWeek).groupBy(attemptDay),
    db
      .select({ day: reviewDay, n: count, c: sql<number>`count(*) filter (where ${wordReview.correct})::int` })
      .from(wordReview)
      .where(reviewsInWeek)
      .groupBy(reviewDay),
    db.select({ tenseId: attempt.tenseId, n: count, c: correct }).from(attempt).where(inWeek).groupBy(attempt.tenseId),
    db
      .select({ n: count, c: correct })
      .from(attempt)
      .where(and(mineAttempts, gte(attempt.createdAt, prev.from), lt(attempt.createdAt, prev.to))),
    db
      .select({
        tenseId: attempt.tenseId,
        answer: attempt.answer,
        types: attempt.errorTypes,
        source: locale === "uk" ? exercise.sourceUk : exercise.sourceRu,
      })
      .from(attempt)
      .innerJoin(exercise, eq(exercise.id, attempt.exerciseId))
      .where(and(inWeek, eq(attempt.isCorrect, false), ne(attempt.answer, "")))
      .orderBy(desc(attempt.createdAt))
      .limit(200),
    db
      .select({ strong: sql<number>`count(*) filter (where ${userWord.stage} >= ${LEARNED_STAGE})::int` })
      .from(userWord)
      .where(and(eq(userWord.userId, userId), gte(userWord.lastReviewedAt, from), lt(userWord.lastReviewedAt, to))),
    db
      .select({ n: count })
      .from(userWord)
      .where(and(eq(userWord.userId, userId), gte(userWord.introducedAt, from), lt(userWord.introducedAt, to))),
    db.select({ level: user.englishLevel }).from(user).where(eq(user.id, userId)).limit(1),
  ]);

  const answersBy = new Map(answerDays.map((r) => [r.day, r]));
  const reviewsBy = new Map(reviewDays.map((r) => [r.day, r]));
  const days = Array.from({ length: 7 }, (_, i) => {
    const day = addDays(week.start, i);
    return { day, answers: answersBy.get(day)?.n ?? 0, reviews: reviewsBy.get(day)?.n ?? 0 };
  });
  const active = days.filter((d) => d.answers + d.reviews > 0).map((d) => d.day);

  const counts = new Map<ErrorType, number>();
  for (const row of wrong) {
    for (const type of new Set(row.types)) {
      if ((ERROR_TYPES as readonly string[]).includes(type)) counts.set(type as ErrorType, (counts.get(type as ErrorType) ?? 0) + 1);
    }
  }

  return {
    weekStart: week.start,
    weekEnd: week.end,
    days,
    activeDays: active.length,
    bestRun: longestStreak(active),
    answers: answerDays.reduce((s, r) => s + r.n, 0),
    correct: answerDays.reduce((s, r) => s + r.c, 0),
    previous: { answers: previous?.n ?? 0, correct: previous?.c ?? 0 },
    tenses: tenseRows
      .filter((r) => isTenseId(r.tenseId))
      .map((r) => ({ tenseId: r.tenseId, name: getTense(r.tenseId as TenseId).name, attempts: r.n, correct: r.c }))
      .sort((a, b) => b.attempts - a.attempts || a.tenseId.localeCompare(b.tenseId)),
    mistakes: [...counts]
      .map(([type, n]) => ({ type, count: n }))
      .sort((a, b) => Number(a.type === "other") - Number(b.type === "other") || b.count - a.count || a.type.localeCompare(b.type)),
    mistakeExamples: wrong.slice(0, EXAMPLE_LIMIT).map((r) => ({ tenseId: r.tenseId, source: r.source, answer: r.answer, errorTypes: r.types })),
    words: {
      reviews: reviewDays.reduce((s, r) => s + r.n, 0),
      correct: reviewDays.reduce((s, r) => s + r.c, 0),
      introduced: introduced?.n ?? 0,
      strong: words?.strong ?? 0,
    },
    level: profile?.level ?? null,
  };
}

export const statsActivity = (s: WeekStats) => s.answers + s.words.reviews;
