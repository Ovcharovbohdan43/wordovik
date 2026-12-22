import { and, desc, eq, ne, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt, user, userTenseStats, userWord, word, wordReview } from "@/lib/db/schema";
import { masteryLevel } from "@/modules/dashboard/mastery";
import { tensesByLearningOrder } from "@/modules/tenses/tenses";
import { ERROR_TYPES, type ErrorType } from "@/modules/translation-tenses/schema";
import { isWordLevel, WORD_LEVELS, type WordLevel } from "@/modules/words/levels";
import { LEARNED_STAGE } from "@/modules/words/srs";
import type { HeatmapDay, LevelCoverage, ProgressData, ProgressRecords } from "./types";

export const HEATMAP_WEEKS = 26;
/** Mistakes are counted over the latest wrong answers: recent habits matter more than old ones. */
export const MISTAKE_SAMPLE = 500;

const DAY_MS = 86_400_000;
const dayString = (d: Date) => d.toISOString().slice(0, 10);
const addDays = (day: string, n: number) => dayString(new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS));

/** Monday of the week `HEATMAP_WEEKS - 1` weeks before the week of `today` (UTC). */
export function heatmapStart(today: string, weeks = HEATMAP_WEEKS): string {
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  return addDays(today, -weekday - (weeks - 1) * 7);
}

/** Longest run of consecutive days among `days` (YYYY-MM-DD, any order). */
export function longestStreak(days: Iterable<string>): number {
  const sorted = [...new Set(days)].sort();
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const day of sorted) {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    prev = day;
  }
  return best;
}

export function computeRecords(answersByDay: Map<string, number>, reviewsByDay: Map<string, number>): ProgressRecords {
  const totals = new Map<string, number>();
  for (const [day, n] of answersByDay) totals.set(day, (totals.get(day) ?? 0) + n);
  for (const [day, n] of reviewsByDay) totals.set(day, (totals.get(day) ?? 0) + n);
  let bestDay: ProgressRecords["bestDay"] = null;
  for (const [day, count] of totals) {
    if (count > 0 && (!bestDay || count > bestDay.count || (count === bestDay.count && day > bestDay.day))) bestDay = { day, count };
  }
  const active = [...totals].filter(([, n]) => n > 0).map(([d]) => d);
  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  return { longestStreak: longestStreak(active), activeDays: active.length, bestDay, answers: sum(answersByDay), reviews: sum(reviewsByDay) };
}

export async function getProgressData(db: Db, params: { userId: string; now?: Date }): Promise<ProgressData> {
  const { userId } = params;
  const today = dayString(params.now ?? new Date());
  const start = heatmapStart(today);
  const attemptDay = sql<string>`to_char(${attempt.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  const reviewDay = sql<string>`to_char(${wordReview.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`;
  const mine = eq(userWord.userId, userId);

  const [answerDays, reviewDays, stats, wrong, memoryRows, levelRows, [profile]] = await Promise.all([
    db.select({ day: attemptDay, n: sql<number>`count(*)::int` }).from(attempt).where(eq(attempt.userId, userId)).groupBy(attemptDay),
    db.select({ day: reviewDay, n: sql<number>`count(*)::int` }).from(wordReview).where(eq(wordReview.userId, userId)).groupBy(reviewDay),
    db.select().from(userTenseStats).where(eq(userTenseStats.userId, userId)),
    db
      .select({ types: attempt.errorTypes })
      .from(attempt)
      .where(and(eq(attempt.userId, userId), eq(attempt.isCorrect, false)))
      .orderBy(desc(attempt.createdAt))
      .limit(MISTAKE_SAMPLE),
    db
      .select({
        fresh: sql<number>`count(*) filter (where ${userWord.stage} <= 1 or ${userWord.reps} = 0)::int`,
        growing: sql<number>`count(*) filter (where ${userWord.stage} between 2 and 3 and ${userWord.reps} > 0)::int`,
        strong: sql<number>`count(*) filter (where ${userWord.stage} between ${LEARNED_STAGE} and 5 and ${userWord.reps} > 0)::int`,
        lasting: sql<number>`count(*) filter (where ${userWord.stage} >= 6 and ${userWord.reps} > 0)::int`,
      })
      .from(userWord)
      .where(mine),
    db
      .select({
        level: word.level,
        total: sql<number>`count(*)::int`,
        seen: sql<number>`count(${userWord.wordId})::int`,
        learned: sql<number>`count(*) filter (where ${userWord.stage} >= ${LEARNED_STAGE})::int`,
      })
      .from(word)
      .leftJoin(userWord, and(eq(userWord.wordId, word.id), mine))
      .where(ne(word.source, "user"))
      .groupBy(word.level),
    db.select({ level: user.englishLevel }).from(user).where(eq(user.id, userId)).limit(1),
  ]);

  const answersByDay = new Map(answerDays.map((r) => [r.day, r.n]));
  const reviewsByDay = new Map(reviewDays.map((r) => [r.day, r.n]));
  const heatmap: HeatmapDay[] = [];
  for (let day = start; day <= today; day = addDays(day, 1)) {
    heatmap.push({ day, answers: answersByDay.get(day) ?? 0, reviews: reviewsByDay.get(day) ?? 0 });
  }

  const byTense = new Map(stats.map((s) => [s.tenseId, s]));
  const tenses = tensesByLearningOrder().map((t) => {
    const s = byTense.get(t.id);
    const attempts = s?.attempts ?? 0;
    const correct = s?.correct ?? 0;
    return {
      tenseId: t.id,
      name: t.name,
      group: t.group,
      aspect: t.aspect,
      attempts,
      accuracy: attempts ? correct / attempts : null,
      level: masteryLevel(attempts, correct),
    };
  });

  // "other" says nothing about what to work on, so it always goes last.
  const counts = new Map<ErrorType, number>();
  for (const row of wrong) {
    for (const type of new Set(row.types)) {
      if ((ERROR_TYPES as readonly string[]).includes(type)) counts.set(type as ErrorType, (counts.get(type as ErrorType) ?? 0) + 1);
    }
  }
  const mistakes = [...counts].map(([type, count]) => ({ type, count })).sort((a, b) => Number(a.type === "other") - Number(b.type === "other") || b.count - a.count || a.type.localeCompare(b.type));

  const levelMap = new Map(levelRows.filter((r) => isWordLevel(r.level)).map((r) => [r.level as WordLevel, r]));
  const levels: LevelCoverage[] = WORD_LEVELS.map((level) => {
    const r = levelMap.get(level);
    return { level, total: r?.total ?? 0, seen: r?.seen ?? 0, learned: r?.learned ?? 0 };
  });

  const m = memoryRows[0];
  return {
    heatmap,
    heatmapStart: start,
    today,
    records: computeRecords(answersByDay, reviewsByDay),
    tenses,
    mistakes,
    mistakesFrom: wrong.length,
    memory: { fresh: m?.fresh ?? 0, growing: m?.growing ?? 0, strong: m?.strong ?? 0, lasting: m?.lasting ?? 0 },
    levels,
    wordLevel: profile?.level && isWordLevel(profile.level) ? profile.level : null,
  };
}
