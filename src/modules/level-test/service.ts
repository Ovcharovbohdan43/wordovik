import { randomUUID } from "node:crypto";
import { and, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { levelTest } from "@/lib/db/schema";
import { AppError } from "@/lib/errors";
import { getCatalogEntry } from "@/modules/grammar/catalog";
import { shuffle } from "@/modules/topic-test/questions";
import { setUserLevel } from "@/modules/words/service";
import { levelAt, measure } from "./ability";
import { compareDictation, grade } from "./grade";
import { getLevelItem, type LevelItem } from "./items";
import { CEFR_LEVELS, isCefrLevel, studyLevel, type CefrLevel } from "./levels";
import { extraSteps, nextItem, outcomesOf, totalSteps, type Step } from "./plan";
import { SKILLS } from "./skills";
import type { LevelResult, LevelTask, LevelTestState, ReviewItem } from "./types";

/** An unfinished test can be continued for a day; later it starts anew. */
const RESUME_MS = 24 * 3600 * 1000;
const PAST_RUNS = 3;

/** One task as it was shown; the rest appears with the answer. */
export interface AskedItem {
  id: string;
  options: string[];
  /** What the learner answered; null is "I don't know". Missing in runs of the first version. */
  given?: string | null;
  score?: number;
  skipped?: boolean;
  /** First version of the test. */
  correct?: boolean;
}

type Row = { id: string; items: AskedItem[]; level: string | null };

const scoreOf = (i: AskedItem) => i.score ?? (i.correct === undefined ? undefined : Number(i.correct));
const isDone = (i: AskedItem) => i.skipped || scoreOf(i) !== undefined;
const stepsOf = (items: readonly AskedItem[]): Step[] => items.map((i) => ({ item: getLevelItem(i.id)!, score: scoreOf(i), skipped: i.skipped }));
const audioUrl = (item: LevelItem) => (item.clip ? `/audio/level/${item.clip.file}.mp3` : undefined);

function toTask(item: LevelItem, options: string[], extra: boolean): LevelTask {
  return {
    skill: item.skill,
    kind: item.kind,
    level: item.level,
    // The words of a dictation are its answer.
    text: item.kind === "dictation" ? "" : item.text,
    options,
    given: item.given,
    keyword: item.keyword,
    passage: item.passage,
    audio: audioUrl(item),
    talk: item.talk?.title,
    extra,
  };
}

function toReview(asked: AskedItem): ReviewItem {
  const item = getLevelItem(asked.id)!;
  return {
    id: item.id,
    skill: item.skill,
    kind: item.kind,
    level: item.level,
    text: item.kind === "dictation" ? "" : item.text,
    given: item.given,
    keyword: item.keyword,
    yours: asked.given,
    answer: item.answer,
    marks: item.kind === "dictation" ? compareDictation(item.answer, asked.given ?? "").marks : undefined,
    topic: item.topic && { id: item.topic, name: getCatalogEntry(item.topic).name },
    gloss: item.gloss,
    passage: item.passage,
    proof: item.proof,
    audio: audioUrl(item),
    transcript: item.clip?.text,
    talk: item.talk?.title,
  };
}

function toResult(items: readonly AskedItem[], level: CefrLevel): LevelResult {
  const ability = measure(outcomesOf(stepsOf(items)));
  const index = CEFR_LEVELS.indexOf(level);
  const scored = items.filter((i) => scoreOf(i) !== undefined);
  return {
    level,
    // The saved level stands even if the model has been tuned since.
    position: Math.max(index, Math.min(index + 0.99, ability.position)),
    confidence: ability.levels[index]!,
    skills: SKILLS.map((skill) => {
      const position = ability.skills[skill];
      return { skill, position: position ?? null, level: position === undefined ? null : levelAt(position) };
    }),
    right: scored.filter((i) => scoreOf(i) === 1).length,
    total: scored.length,
    review: scored.filter((i) => scoreOf(i)! < 1).map(toReview),
  };
}

function toState({ id, items, level }: Row): LevelTestState {
  const open = items.find((i) => !isDone(i));
  const item = open && getLevelItem(open.id);
  const steps = stepsOf(items);
  return {
    id,
    answered: items.filter(isDone).length,
    total: totalSteps(steps),
    task: item ? toTask(item, open.options, extraSteps(steps) > 0) : null,
    result: isCefrLevel(level) ? toResult(items, level) : null,
  };
}

function ask(items: readonly AskedItem[], seen: ReadonlySet<string>, random: () => number): AskedItem | null {
  const item = nextItem(stepsOf(items), seen, random);
  return item && { id: item.id, options: item.kind === "choice" ? shuffle([item.answer, ...item.wrong], random) : [] };
}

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

/**
 * Grades one answer (null: "I don't know") and gives the next task or the level.
 * `skip` leaves out the rest of the listening for those who cannot listen now.
 */
export async function answerLevelQuestion(
  db: Db,
  params: { userId: string; testId: string; index: number; answer: string | null; skip?: boolean; now?: Date; random?: () => number },
): Promise<LevelTestState> {
  const [row] = await db
    .select()
    .from(levelTest)
    .where(and(eq(levelTest.id, params.testId), eq(levelTest.userId, params.userId)))
    .limit(1);
  if (!row) throw new AppError("not_found", "Test not found");
  const current = row.items[params.index];
  const item = current && getLevelItem(current.id);
  if (!item || row.finishedAt || params.index !== row.answered) throw new AppError("invalid_input", "Not the current question");
  if (params.skip && item.skill !== "listening") throw new AppError("invalid_input", "Only listening can be skipped");

  const next = row.items.with(params.index, params.skip ? { ...current, skipped: true } : { ...current, given: params.answer, score: grade(item, params.answer) });
  const following = ask(next, await seenBefore(db, params.userId, row.id), params.random ?? Math.random);
  if (following) next.push(following);
  const level = following ? null : measure(outcomesOf(stepsOf(next))).level;
  // The position is checked again on write: a double click cannot answer twice.
  const saved = await db
    .update(levelTest)
    .set({ items: next, answered: params.index + 1, level, finishedAt: following ? null : (params.now ?? new Date()) })
    .where(and(eq(levelTest.id, row.id), eq(levelTest.answered, params.index)))
    .returning({ id: levelTest.id });
  if (!saved.length) throw new AppError("invalid_input", "Already answered");
  if (level) await setUserLevel(db, params.userId, studyLevel(level));
  return toState({ id: row.id, items: next, level });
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
