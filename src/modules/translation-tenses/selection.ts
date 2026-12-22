import { and, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { exercise, userTenseStats } from "@/lib/db/schema";
import type { Locale } from "@/i18n/locales";
import type { TenseId } from "@/modules/tenses/tenses";
import { isDue, loadReviews } from "./review";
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
  /** Seen before and due for repetition. */
  review: boolean;
}

/** Share of repetitions while there are both due and new sentences. */
const REVIEW_SHARE = 0.6;
/** A tense with due sentences comes up more often, up to this many of them. */
const MAX_DUE_BOOST = 6;
/** Pick among the most overdue, so skipping one does not bring it straight back. */
const OVERDUE_POOL = 5;

export async function pickNextExercise(
  db: Db,
  params: {
    userId: string;
    tenseIds: readonly TenseId[];
    locale: Locale;
    /** Sentence on the screen now: never served twice in a row while there is another one. */
    excludeId?: string;
    random?: () => number;
    now?: Date;
  },
): Promise<NextExercise | null> {
  const random = params.random ?? Math.random;
  const now = params.now ?? new Date();
  if (params.tenseIds.length === 0) return null;

  const [stats, reviews] = await Promise.all([
    db
      .select()
      .from(userTenseStats)
      .where(and(eq(userTenseStats.userId, params.userId), inArray(userTenseStats.tenseId, [...params.tenseIds]))),
    loadReviews(db, params.userId, params.tenseIds),
  ]);
  const byTense = new Map(stats.map((s) => [s.tenseId, s]));
  const dueIn = (tenseId: string) => reviews.filter((r) => r.tenseId === tenseId && r.exerciseId !== params.excludeId && isDue(r, now));
  const tenseId = pickWeighted(
    params.tenseIds,
    (t) => tenseWeight(byTense.get(t)) + Math.min(dueIn(t).length, MAX_DUE_BOOST) / 2,
    random,
  );

  const base = and(eq(exercise.type, TRAINER_TYPE), eq(exercise.status, "approved"), eq(exercise.tenseId, tenseId));
  const notCurrent = params.excludeId ? ne(exercise.id, params.excludeId) : undefined;
  // ORDER BY random() is fine for a bank of thousands per tense; switch to keyset sampling beyond that.
  const pick = async (where: ReturnType<typeof and>) =>
    (await db.select().from(exercise).where(where).orderBy(sql`random()`).limit(1))[0];

  const seen = reviews.filter((r) => r.tenseId === tenseId).sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime());
  const overdue = dueIn(tenseId)
    .sort((a, b) => a.dueAt.getTime() - b.dueAt.getTime())
    .slice(0, OVERDUE_POOL)
    .map((r) => r.exerciseId);
  const pickDue = async () => (overdue.length ? pick(and(base, inArray(exercise.id, overdue))) : undefined);
  const pickNew = () => pick(and(base, notCurrent, notInArray(exercise.id, seen.map((r) => r.exerciseId))));

  const reviewFirst = overdue.length > 0 && random() < REVIEW_SHARE;
  let row = reviewFirst ? ((await pickDue()) ?? (await pickNew())) : ((await pickNew()) ?? (await pickDue()));
  // Everything is learned and nothing is due: repeat what comes up soonest.
  const soonest = seen.filter((r) => r.exerciseId !== params.excludeId).slice(0, OVERDUE_POOL).map((r) => r.exerciseId);
  if (!row && soonest.length) row = await pick(and(base, inArray(exercise.id, soonest)));
  row ??= await pick(base);
  if (!row) return null;
  return {
    id: row.id,
    tenseId: row.tenseId,
    level: row.level,
    sourceText: params.locale === "uk" ? row.sourceUk : row.sourceRu,
    review: overdue.includes(row.id),
  };
}
