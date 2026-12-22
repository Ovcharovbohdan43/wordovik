import { and, desc, eq, gte, sql } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { timestamptz } from "@/lib/db/sql";
import { attempt } from "@/lib/db/schema";
import { isTenseId, type TenseId } from "@/modules/tenses/tenses";

/** How many recent answers decide which tenses are pre-selected on return. */
const RECENT_FOR_TENSES = 30;
/** Today's results kept for the session bar (the bar shows the last 12 as dots). */
const TODAY_LIMIT = 500;

/** What the trainer needs to continue where the learner stopped, instead of starting from zero. */
export interface TrainerState {
  /** All answers ever: 0 means a first visit (show the full introduction). */
  totalAnswers: number;
  /** Today's results (UTC day), oldest first. */
  today: boolean[];
  /** Tenses practised most recently, in learning order of first appearance. */
  recentTenses: TenseId[];
}

export async function getTrainerState(db: Db, userId: string, now = new Date()): Promise<TrainerState> {
  const dayStart = timestamptz(new Date(`${now.toISOString().slice(0, 10)}T00:00:00Z`));
  const mine = eq(attempt.userId, userId);
  const [[total], todayRows, recent] = await Promise.all([
    db.select({ n: sql<number>`count(*)::int` }).from(attempt).where(mine),
    db
      .select({ ok: attempt.isCorrect })
      .from(attempt)
      .where(and(mine, gte(attempt.createdAt, dayStart)))
      .orderBy(desc(attempt.createdAt))
      .limit(TODAY_LIMIT),
    db.select({ tenseId: attempt.tenseId }).from(attempt).where(mine).orderBy(desc(attempt.createdAt)).limit(RECENT_FOR_TENSES),
  ]);
  return {
    totalAnswers: total?.n ?? 0,
    today: todayRows.map((r) => r.ok).reverse(),
    recentTenses: [...new Set(recent.map((r) => r.tenseId))].filter(isTenseId),
  };
}
