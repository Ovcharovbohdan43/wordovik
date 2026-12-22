import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { levelTest } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { shuffle } from "@/modules/topic-test/questions";
import { setUserLevel } from "@/modules/words/service";
import { estimateLevel, nextLevels } from "./estimate";
import { getLevelItem, LEVEL_ITEMS } from "./items";
import { isCefrLevel, studyLevel, type CefrLevel } from "./levels";
import type { LevelTestState } from "./types";

export const LEVEL_TEST_LENGTH = 12;
/** An unfinished test can be continued for a day; later it starts anew. */
const RESUME_MS = 24 * 3600 * 1000;
const PAST_RUNS = 3;

/** One question as it was asked; `correct` appears with the answer. */
export interface AskedItem {
  id: string;
  options: string[];
  correct?: boolean;
}

type Row = { id: string; items: AskedItem[]; level: string | null };

const outcomes = (items: readonly AskedItem[]) =>
  items.flatMap((i) => (i.correct === undefined ? [] : [{ level: getLevelItem(i.id)!.level, correct: i.correct }]));

function toState({ id, items, level }: Row): LevelTestState {
  const done = items.filter((i) => i.correct !== undefined);
  const open = items.find((i) => i.correct === undefined);
  const item = open && getLevelItem(open.id);
  return {
    id,
    answered: done.length,
    total: LEVEL_TEST_LENGTH,
    question: item ? { level: item.level, text: item.text, options: open.options } : null,
    result: isCefrLevel(level)
      ? {
          level,
          right: done.filter((i) => i.correct).length,
          mistakes: done.filter((i) => !i.correct).map((i) => ({ text: getLevelItem(i.id)!.text, answer: getLevelItem(i.id)!.answer })),
        }
      : null,
  };
}

/** The most telling question left; ones not seen in earlier runs come first. */
function ask(items: readonly AskedItem[], seen: ReadonlySet<string>, random: () => number): AskedItem {
  const used = new Set(items.map((i) => i.id));
  for (const level of nextLevels(outcomes(items))) {
    const left = shuffle(LEVEL_ITEMS.filter((i) => i.level === level && !used.has(i.id)), random);
    const item = left.find((i) => !seen.has(i.id)) ?? left[0];
    if (item) return { id: item.id, options: shuffle([item.answer, ...item.wrong], random) };
  }
  throw new Error("The level test ran out of questions");
}

async function seenBefore(db: Db, userId: string): Promise<Set<string>> {
  const runs = await db.select({ items: levelTest.items }).from(levelTest).where(eq(levelTest.userId, userId)).orderBy(desc(levelTest.createdAt)).limit(PAST_RUNS);
  return new Set(runs.flatMap((r) => (r.items as AskedItem[]).map((i) => i.id)));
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
  if (open && (open.items as AskedItem[]).every((i) => getLevelItem(i.id))) return toState(open as Row);
  const row = { id: randomUUID(), items: [ask([], await seenBefore(db, params.userId), params.random ?? Math.random)], level: null };
  await db.insert(levelTest).values({ ...row, userId: params.userId, createdAt: now });
  return toState(row);
}

/** Grades one answer (null: "I don't know") and gives the next question or the level. */
export async function answerLevelQuestion(
  db: Db,
  params: { userId: string; testId: string; index: number; answer: string | null; now?: Date; random?: () => number },
): Promise<LevelTestState> {
  const [row] = await db
    .select()
    .from(levelTest)
    .where(and(eq(levelTest.id, params.testId), eq(levelTest.userId, params.userId)))
    .limit(1);
  if (!row) throw new AppError("not_found", "Test not found");
  const items = row.items as AskedItem[];
  const current = items[params.index];
  const item = current && getLevelItem(current.id);
  if (!item || row.finishedAt || params.index !== row.answered) throw new AppError("invalid_input", "Not the current question");

  const next: AskedItem[] = items.with(params.index, { ...current, correct: params.answer === item.answer });
  const finished = next.length === LEVEL_TEST_LENGTH;
  if (!finished) next.push(ask(next, await seenBefore(db, params.userId), params.random ?? Math.random));
  const level = finished ? estimateLevel(outcomes(next)) : null;
  // The position is checked again on write: a double click cannot answer twice.
  const saved = await db
    .update(levelTest)
    .set({ items: next, answered: params.index + 1, level, finishedAt: finished ? (params.now ?? new Date()) : null })
    .where(and(eq(levelTest.id, row.id), eq(levelTest.answered, params.index)))
    .returning({ id: levelTest.id });
  if (!saved.length) throw new AppError("invalid_input", "Already answered");
  if (level) await setUserLevel(db, params.userId, studyLevel(level));
  return toState({ id: row.id, items: next, level });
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
