import { and, eq, gt, inArray, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { attempt, exercise, userTenseStats } from "@/lib/db/schema";
import type { Locale } from "@/i18n/locales";
import type { TenseId } from "@/modules/tenses/tenses";
import { TRAINER_TYPE } from "./service";

export interface TenseStat {
  tenseId: string;
  attempts: number;
  correct: number;
}

/**
 * Weak and rarely practiced tenses get picked more often.
 * New tense: 3. Otherwise 1 + 2 * error rate (+1 while under 5 attempts).
 */
export function tenseWeight(stat: TenseStat | undefined): number {
  if (!stat || stat.attempts === 0) return 3;
  const errorRate = 1 - stat.correct / stat.attempts;
  return 1 + 2 * errorRate + (stat.attempts < 5 ? 1 : 0);
}

export function pickWeighted<T>(items: readonly T[], weight: (item: T) => number, random: () => number): T {
  const weights = items.map(weight);
  const total = weights.reduce((a, b) => a + b, 0);
  let r = random() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i]!;
    if (r < 0) return items[i]!;
  }
  return items[items.length - 1]!;
}

export interface NextExercise {
  id: string;
  tenseId: string;
  level: string;
  sourceText: string;
}

const RECENT_DAYS = 7;

export async function pickNextExercise(
  db: Db,
  params: { userId: string; tenseIds: readonly TenseId[]; locale: Locale; random?: () => number },
): Promise<NextExercise | null> {
  const random = params.random ?? Math.random;
  if (params.tenseIds.length === 0) return null;

  const stats = await db
    .select()
    .from(userTenseStats)
    .where(and(eq(userTenseStats.userId, params.userId), inArray(userTenseStats.tenseId, [...params.tenseIds])));
  const byTense = new Map(stats.map((s) => [s.tenseId, s]));
  const tenseId = pickWeighted(params.tenseIds, (t) => tenseWeight(byTense.get(t)), random);

  // Exercises the user solved correctly in the last week are skipped while others remain.
  const since = new Date(Date.now() - RECENT_DAYS * 24 * 3600 * 1000);
  const solved = db
    .select({ id: attempt.exerciseId })
    .from(attempt)
    .where(and(eq(attempt.userId, params.userId), eq(attempt.isCorrect, true), gt(attempt.createdAt, since)));

  const base = and(eq(exercise.type, TRAINER_TYPE), eq(exercise.status, "approved"), eq(exercise.tenseId, tenseId));
  // ORDER BY random() is fine for a bank of thousands per tense; switch to keyset sampling beyond that.
  const pick = (where: ReturnType<typeof and>) =>
    db.select().from(exercise).where(where).orderBy(sql`random()`).limit(1);

  const [fresh] = await pick(and(base, notInArray(exercise.id, solved)));
  const row = fresh ?? (await pick(base))[0];
  if (!row) return null;
  return {
    id: row.id,
    tenseId: row.tenseId,
    level: row.level,
    sourceText: params.locale === "uk" ? row.sourceUk : row.sourceRu,
  };
}
