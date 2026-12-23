import { AppError } from "@/lib/errors";
import { getCatalogEntry } from "@/modules/grammar/catalog";
import { shuffle } from "@/modules/topic-test/questions";
import { levelAt, measure } from "./ability";
import { compareDictation, grade } from "./grade";
import { getLevelItem, type LevelItem } from "./items";
import { CEFR_LEVELS, isCefrLevel, type CefrLevel } from "./levels";
import { extraSteps, nextItem, outcomesOf, totalSteps, type Step } from "./plan";
import { SKILLS } from "./skills";
import type { LevelResult, LevelTask, LevelTestState, ReviewItem } from "./types";

/** One run of the test without the question of where it is kept: in the database or with a guest. */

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

export type Run = { id: string; items: AskedItem[]; level: string | null };

const scoreOf = (i: AskedItem) => i.score ?? (i.correct === undefined ? undefined : Number(i.correct));
const isDone = (i: AskedItem) => i.skipped || scoreOf(i) !== undefined;
export const stepsOf = (items: readonly AskedItem[]): Step[] => items.map((i) => ({ item: getLevelItem(i.id)!, score: scoreOf(i), skipped: i.skipped }));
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

export function toResult(items: readonly AskedItem[], level: CefrLevel): LevelResult {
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

export function toState({ id, items, level }: Run): LevelTestState {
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

export function ask(items: readonly AskedItem[], seen: ReadonlySet<string>, random: () => number): AskedItem | null {
  const item = nextItem(stepsOf(items), seen, random);
  return item && { id: item.id, options: item.kind === "choice" ? shuffle([item.answer, ...item.wrong], random) : [] };
}

export interface Answer {
  index: number;
  /** null: "I don't know". */
  answer: string | null;
  /** Leaves out the rest of the listening for those who cannot listen now. */
  skip?: boolean;
}

/** Grades one answer and adds the next task, or the level when the test is over. */
export function advance(items: readonly AskedItem[], { index, answer, skip }: Answer, seen: ReadonlySet<string>, random: () => number): { items: AskedItem[]; level: CefrLevel | null } {
  const current = items[index];
  const item = current && getLevelItem(current.id);
  if (!item || index !== items.filter(isDone).length) throw new AppError("invalid_input", "Not the current question");
  if (skip && item.skill !== "listening") throw new AppError("invalid_input", "Only listening can be skipped");
  const next = items.with(index, skip ? { ...current, skipped: true } : { ...current, given: answer, score: grade(item, answer) });
  const following = ask(next, seen, random);
  if (following) next.push(following);
  return { items: next, level: following ? null : measure(outcomesOf(stepsOf(next))).level };
}
