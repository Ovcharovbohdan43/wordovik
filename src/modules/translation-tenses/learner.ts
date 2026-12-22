import { getCatalogEntry, GRAMMAR_LEVELS } from "@/modules/grammar/catalog";
import { isTenseId, type TenseId } from "@/modules/tenses/tenses";
import type { AnswerRow } from "./review";
import type { ErrorType } from "./schema";
import { TRAINABLE_ERRORS, type SentenceForm, type Traits } from "./traits";

/**
 * Learner model: who this learner is right now, replayed from the answer history on every request.
 * Nothing is stored, so each answer changes the very next choice. Three parts:
 *  1. skill estimates (Elo-style): overall, per tense and per sentence form;
 *  2. recurring mistakes: a leaky counter per mistake type and per pair of confused tenses. A mistake
 *     fills it, a correct answer where the mistake was possible drains it, time lets it fade;
 *  3. recent form: how the last answers went, to make the next sentence easier or harder.
 */

export interface AnswerEvent extends AnswerRow {
  errorTypes: readonly string[];
  /** The other tense the learner used or named instead of the right one. */
  confusedWith: string | null;
}

export interface Sentence {
  id: string;
  tenseId: TenseId;
  level: string;
  traits: Traits;
}

export type Pattern =
  | { kind: "error"; type: ErrorType; strength: number; count: number }
  | { kind: "confusion"; tenses: [TenseId, TenseId]; strength: number; count: number };

export interface LearnerModel {
  /** Chance of a correct answer, 0..1. */
  predict: (s: Sentence) => number;
  /** Answers given in this tense. */
  answersIn: (tenseId: TenseId) => number;
  /** Recurring mistakes that are not fixed yet, strongest first. */
  patterns: Pattern[];
  /** Success rate to aim for with the next sentence. */
  targetSuccess: number;
  /** Newest answers first. */
  recent: AnswerEvent[];
}

const DAY_MS = 86_400_000;
/** A mistake loses half of its weight after this many answers, or after this many days. */
const HALF_LIFE_ANSWERS = 20;
const HALF_LIFE_DAYS = 14;
/** How much of a mistake one correct answer in the same situation makes up for. */
const RELIEF = 0.35;
/** One slip is not a habit. */
const MIN_COUNT = 2;
const MIN_STRENGTH = 0.8;
/** The mistake count shown to the learner covers this many latest answers. */
export const PATTERN_WINDOW = 30;

const levelIndex = (level: string) => Math.max(0, (GRAMMAR_LEVELS as readonly string[]).indexOf(level));

/** Harder: higher level, later tense, not a plain statement, longer. About 0 for A1 Present Simple, about 3.5 for the top. */
export function difficulty(s: Sentence): number {
  const form = { affirmative: 0, negative: 0.2, question: 0.35 }[s.traits.form];
  return 0.4 * levelIndex(s.level) + 0.35 * levelIndex(getCatalogEntry(s.tenseId).level) + form + 0.05 * Math.max(0, s.traits.words - 5);
}

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const pairKey = (a: string, b: string) => [a, b].sort().join("|");
const isTrainable = (type: string): type is ErrorType => (TRAINABLE_ERRORS as readonly string[]).includes(type);

/** `events` oldest first; `sentences` by id (an answer to a removed sentence still counts, without its form). */
export function buildLearner(
  events: readonly AnswerEvent[],
  sentences: ReadonlyMap<string, Sentence>,
  now: Date,
  /** CEFR level the learner chose for words, a starting guess until there are answers. */
  startLevel?: string | null,
): LearnerModel {
  let overall = 1.2 + (startLevel ? 0.6 * levelIndex(startLevel) : 0);
  const byTense = new Map<TenseId, { skill: number; n: number }>();
  const byForm = new Map<SentenceForm, number>();
  const strength = new Map<string, number>();
  const count = new Map<string, number>();

  const chance = (s: Sentence) => sigmoid(overall + (byTense.get(s.tenseId)?.skill ?? 0) + (byForm.get(s.traits.form) ?? 0) - difficulty(s));

  let prev: Date | null = null;
  events.forEach((e, i) => {
    if (!isTenseId(e.tenseId)) return;
    const days = prev ? Math.max(0, e.createdAt.getTime() - prev.getTime()) / DAY_MS : 0;
    const fade = 0.5 ** (1 / HALF_LIFE_ANSWERS + days / HALF_LIFE_DAYS);
    for (const [k, v] of strength) strength.set(k, v * fade);
    prev = e.createdAt;

    const s = sentences.get(e.exerciseId);
    const tense = byTense.get(e.tenseId) ?? { skill: 0, n: 0 };
    if (s) {
      const surprise = (e.isCorrect ? 1 : 0) - chance(s);
      // Big steps while little is known about the learner, small ones later; never zero, people do change.
      const step = 0.25 + 0.55 / (1 + 0.15 * tense.n);
      overall += (0.1 + 0.4 / (1 + 0.1 * i)) * surprise;
      tense.skill += step * surprise;
      byForm.set(s.traits.form, (byForm.get(s.traits.form) ?? 0) + 0.2 * surprise);
    }
    byTense.set(e.tenseId, { skill: tense.skill, n: tense.n + 1 });

    const inWindow = i >= events.length - PATTERN_WINDOW;
    const hit = (key: string) => {
      strength.set(key, (strength.get(key) ?? 0) + 1);
      if (inWindow) count.set(key, (count.get(key) ?? 0) + 1);
    };
    const relieve = (key: string) => strength.set(key, Math.max(0, strength.get(key)! - RELIEF));

    const confused = e.confusedWith && isTenseId(e.confusedWith) && e.confusedWith !== e.tenseId ? pairKey(e.tenseId, e.confusedWith) : null;
    if (confused) hit(`tense:${confused}`);
    if (!e.isCorrect) {
      for (const type of new Set(e.errorTypes)) if (isTrainable(type)) hit(`error:${type}`);
    } else {
      for (const key of strength.keys()) {
        const [kind, value] = key.split(":") as [string, string];
        if (kind === "tense" ? value !== confused && value.split("|").includes(e.tenseId) : s?.traits.trains.has(value as ErrorType)) relieve(key);
      }
    }
  });

  const last = events.at(-1)?.createdAt ?? now;
  const idle = Math.max(0, now.getTime() - last.getTime()) / DAY_MS;
  const patterns = [...strength]
    .map(([key, v]): Pattern => {
      const [kind, value] = key.split(":") as [string, string];
      const base = { strength: v * 0.5 ** (idle / HALF_LIFE_DAYS), count: count.get(key) ?? 0 };
      return kind === "tense" ? { kind: "confusion", tenses: value.split("|") as [TenseId, TenseId], ...base } : { kind: "error", type: value as ErrorType, ...base };
    })
    .filter((p) => p.count >= MIN_COUNT && p.strength >= MIN_STRENGTH)
    .sort((a, b) => b.strength - a.strength);

  const recent = events.slice(-PATTERN_WINDOW).reverse();
  return { predict: chance, answersIn: (t) => byTense.get(t)?.n ?? 0, patterns, targetSuccess: targetSuccess(recent, now), recent };
}

const SESSION_GAP_MS = 45 * 60_000;

/**
 * Learning is fastest when most, but not all, answers are right. After failures in a row the next
 * sentence gets easier, on a winning streak it gets harder. Only the current session counts.
 */
export function targetSuccess(recent: ReadonlyArray<Pick<AnswerRow, "isCorrect" | "createdAt">>, now: Date): number {
  if (!recent.length || now.getTime() - recent[0]!.createdAt.getTime() > SESSION_GAP_MS) return 0.78;
  let run = 1;
  while (run < recent.length && run < 6 && recent[run]!.isCorrect === recent[0]!.isCorrect) run++;
  if (!recent[0]!.isCorrect) return run >= 3 ? 0.92 : run === 2 ? 0.86 : 0.78;
  return run >= 6 ? 0.6 : run >= 4 ? 0.68 : 0.75;
}
