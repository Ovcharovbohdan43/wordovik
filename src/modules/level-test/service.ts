import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { levelTest } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { setUserLevel } from "@/modules/words/service";
import { getLevelItem } from "./items";
import { isCefrLevel, studyLevel, type CefrLevel } from "./levels";
import { advance, ask, toResult, toState, type Answer } from "./run";
import type { LevelResult, LevelTestState } from "./types";

/** An unfinished test can be continued for a day; later it starts anew. */
export const RESUME_MS = 24 * 3600 * 1000;
const PAST_RUNS = 3;

async function seenBefore(db: Db, userId: string, current?: string): Promise<Set<string>> {
  const runs = await db
    .select({ id: levelTest.id, items: levelTest.items })
    .from(levelTest)
    .where(eq(levelTest.userId, userId))
    .orderBy(desc(levelTest.createdAt))
    .limit(PAST_RUNS + 1);
  return new Set(runs.filter((r) => r.id !== current).flatMap((r) => r.items.map((i) => i.id)));
}

/** Continues the open test or starts a new one. */
export async function startLevelTest(db: Db, params: { userId: string; now?: Date; random?: () => number }): Promise<LevelTestState> {
  const now = params.now ?? new Date();
  const [open] = await db
    .select()
    .from(levelTest)
    .where(and(eq(levelTest.userId, params.userId), isNull(levelTest.finishedAt), gt(levelTest.createdAt, new Date(now.getTime() - RESUME_MS))))
    .orderBy(desc(levelTest.createdAt))
    .limit(1);
  // A question removed from the list since then cannot be graded: start anew.
  if (open && open.items.every((i) => getLevelItem(i.id))) return toState(open);
  const row = { id: randomUUID(), items: [ask([], await seenBefore(db, params.userId), params.random ?? Math.random)!], level: null };
  await db.insert(levelTest).values({ ...row, userId: params.userId, createdAt: now });
  return toState(row);
}

/** Grades one answer and gives the next task or the level. */
export async function answerLevelQuestion(
  db: Db,
  { userId, testId, now, random, ...answer }: Answer & { userId: string; testId: string; now?: Date; random?: () => number },
): Promise<LevelTestState> {
  const [row] = await db
    .select()
    .from(levelTest)
    .where(and(eq(levelTest.id, testId), eq(levelTest.userId, userId)))
    .limit(1);
  if (!row) throw new AppError("not_found", "Test not found");
  if (row.finishedAt) throw new AppError("invalid_input", "The test is over");
  const { items, level } = advance(row.items, answer, await seenBefore(db, userId, row.id), random ?? Math.random);
  // The position is checked again on write: a double click cannot answer twice.
  const saved = await db
    .update(levelTest)
    .set({ items, answered: answer.index + 1, level, finishedAt: level && (now ?? new Date()) })
    .where(and(eq(levelTest.id, row.id), eq(levelTest.answered, answer.index)))
    .returning({ id: levelTest.id });
  if (!saved.length) throw new AppError("invalid_input", "Already answered");
  if (level) await setUserLevel(db, userId, studyLevel(level));
  return toState({ id: row.id, items, level });
}

async function latestFinished(db: Db, userId: string) {
  const [row] = await db
    .select()
    .from(levelTest)
    .where(and(eq(levelTest.userId, userId), isNotNull(levelTest.finishedAt)))
    .orderBy(desc(levelTest.finishedAt))
    .limit(1);
  return row;
}

/** Result of the latest finished test with its mistakes, to come back to them later. */
export async function getLastResult(db: Db, userId: string): Promise<LevelResult | null> {
  const row = await latestFinished(db, userId);
  if (!row || !isCefrLevel(row.level)) return null;
  return toResult(row.items.filter((i) => getLevelItem(i.id)), row.level);
}

/** Level from the latest finished test, or null if there was none. */
export async function getTestedLevel(db: Db, userId: string): Promise<CefrLevel | null> {
  const [row] = await db
    .select({ level: levelTest.level })
    .from(levelTest)
    .where(and(eq(levelTest.userId, userId), isNotNull(levelTest.finishedAt)))
    .orderBy(desc(levelTest.finishedAt))
    .limit(1);
  return isCefrLevel(row?.level) ? row.level : null;
}
