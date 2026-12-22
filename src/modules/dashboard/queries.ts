import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt, exercise, userTenseStats, userWord, wordReview } from "@/lib/db/schema";
import type { Locale } from "@/i18n/locales";
import { tensesByLearningOrder, type TenseGroup, type TenseId } from "@/modules/tenses/tenses";
import { isDue, loadReviews } from "@/modules/translation-tenses/review";
import { NEW_WORDS_PER_DAY } from "@/modules/words/srs";

import { loadLearnedPages } from "@/modules/topic-test/service";
import { DAILY_GOAL, masteryLevel, type MasteryLevel } from "./mastery";

export { DAILY_GOAL, masteryLevel, type MasteryLevel } from "./mastery";
const WEEK_DAYS = 7;
const STREAK_LOOKBACK_DAYS = 366;


export interface TenseMastery {
  tenseId: TenseId;
  name: string;
  group: TenseGroup;
  attempts: number;
  correct: number;
  accuracy: number | null;
  level: MasteryLevel;
}

export interface DayActivity {
  /** UTC day, YYYY-MM-DD. */
  day: string;
  attempts: number;
  correct: number;
}

export interface RecentAttempt {
  id: string;
  tenseId: string;
  sourceText: string;
  answer: string;
  isCorrect: boolean;
  createdAt: Date;
}

export interface DashboardData {
  totals: { attempts: number; correct: number; accuracy: number | null };
  today: { attempts: number; goal: number };
  /** Today's word work: new words against the daily norm (as on the words page) and reviews done. */
  wordsToday: { introduced: number; goal: number; reviewed: number };
  /** Spaced repetition waiting now. */
  due: { words: number; sentences: number; sentenceTenses: TenseId[] };
  streak: number;
  week: DayActivity[];
  tenses: TenseMastery[];
  recommended: TenseId[];
  masteredCount: number;
  recent: RecentAttempt[];
}


export function utcDayString(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(day: string, delta: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return utcDayString(d);
}

/**
 * Consecutive days with at least one answer, ending today. If there is nothing
 * today yet, a streak that ended yesterday is still alive (not broken until midnight).
 */
export function computeStreak(activeDays: ReadonlySet<string>, today: string): number {
  let cursor = activeDays.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (activeDays.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Weakest tenses first: in-progress with the lowest accuracy, then not-started ones in learning order. */
export function recommendTenses(tenses: readonly TenseMastery[], count = 3): TenseId[] {
  const learning = tenses
    .filter((t) => t.level === "learning")
    .sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0));
  const fresh = tenses.filter((t) => t.level === "new");
  const mastered = tenses.filter((t) => t.level === "mastered").sort((a, b) => (a.accuracy ?? 0) - (b.accuracy ?? 0));
  return [...learning, ...fresh, ...mastered].slice(0, count).map((t) => t.tenseId);
}

export async function getDashboardData(
  db: Db,
  params: { userId: string; locale: Locale; now?: Date },
): Promise<DashboardData> {
  const now = params.now ?? new Date();
  const today = utcDayString(now);
  const weekStart = addDays(today, -(WEEK_DAYS - 1));
  const lookback = new Date(`${addDays(today, -STREAK_LOOKBACK_DAYS)}T00:00:00Z`);
  const dayExpr = sql<string>`to_char(${attempt.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;

  const dayStart = new Date(`${today}T00:00:00Z`);
  const [stats, daily, recentRows, [introduced], [reviewed], [dueWords], reviews, learned] = await Promise.all([
    db.select().from(userTenseStats).where(eq(userTenseStats.userId, params.userId)),
    db
      .select({
        day: dayExpr,
        attempts: sql<number>`count(*)::int`,
        correct: sql<number>`count(*) filter (where ${attempt.isCorrect})::int`,
      })
      .from(attempt)
      .where(and(eq(attempt.userId, params.userId), gte(attempt.createdAt, lookback)))
      .groupBy(dayExpr),
    db
      .select({
        id: attempt.id,
        tenseId: attempt.tenseId,
        answer: attempt.answer,
        isCorrect: attempt.isCorrect,
        createdAt: attempt.createdAt,
        sourceRu: exercise.sourceRu,
        sourceUk: exercise.sourceUk,
      })
      .from(attempt)
      .innerJoin(exercise, eq(exercise.id, attempt.exerciseId))
      .where(eq(attempt.userId, params.userId))
      .orderBy(desc(attempt.createdAt))
      .limit(5),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(userWord)
      .where(and(eq(userWord.userId, params.userId), eq(userWord.origin, "level"), gte(userWord.introducedAt, dayStart))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(wordReview)
      .where(and(eq(wordReview.userId, params.userId), gte(wordReview.createdAt, dayStart))),
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(userWord)
      .where(and(eq(userWord.userId, params.userId), lte(userWord.dueAt, now))),
    loadReviews(db, params.userId),
    loadLearnedPages(db, params.userId),
  ]);
  const dueSentences = reviews.filter((r) => isDue(r, now));

  const byTense = new Map(stats.map((s) => [s.tenseId, s]));
  const tenses: TenseMastery[] = tensesByLearningOrder().map((t) => {
    const s = byTense.get(t.id);
    const attempts = s?.attempts ?? 0;
    const correct = s?.correct ?? 0;
    return {
      tenseId: t.id,
      name: t.name,
      group: t.group,
      attempts,
      correct,
      accuracy: attempts ? correct / attempts : null,
      level: masteryLevel(attempts, learned.has(t.id)),
    };
  });

  const totalAttempts = tenses.reduce((a, t) => a + t.attempts, 0);
  const totalCorrect = tenses.reduce((a, t) => a + t.correct, 0);
  const dailyMap = new Map(daily.map((d) => [d.day, d]));
  const week: DayActivity[] = Array.from({ length: WEEK_DAYS }, (_, i) => {
    const day = addDays(weekStart, i);
    const d = dailyMap.get(day);
    return { day, attempts: d?.attempts ?? 0, correct: d?.correct ?? 0 };
  });

  return {
    totals: { attempts: totalAttempts, correct: totalCorrect, accuracy: totalAttempts ? totalCorrect / totalAttempts : null },
    today: { attempts: dailyMap.get(today)?.attempts ?? 0, goal: DAILY_GOAL },
    wordsToday: { introduced: introduced?.n ?? 0, goal: NEW_WORDS_PER_DAY, reviewed: reviewed?.n ?? 0 },
    due: {
      words: dueWords?.n ?? 0,
      sentences: dueSentences.length,
      sentenceTenses: tensesByLearningOrder().map((t) => t.id).filter((id) => dueSentences.some((r) => r.tenseId === id)),
    },
    streak: computeStreak(new Set(daily.filter((d) => d.attempts > 0).map((d) => d.day)), today),
    week,
    tenses,
    recommended: recommendTenses(tenses),
    masteredCount: tenses.filter((t) => t.level === "mastered").length,
    recent: recentRows.map((r) => ({
      id: r.id,
      tenseId: r.tenseId,
      answer: r.answer,
      isCorrect: r.isCorrect,
      createdAt: r.createdAt,
      sourceText: params.locale === "uk" ? r.sourceUk : r.sourceRu,
    })),
  };
}
