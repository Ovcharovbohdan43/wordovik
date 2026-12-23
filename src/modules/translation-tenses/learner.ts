import { getCatalogEntry, GRAMMAR_LEVELS } from "@/modules/grammar/catalog";
import { isTenseId, type TenseId } from "@/modules/tenses/tenses";
import { readEvidence, type AnswerEvent, type Evidence } from "./evidence";
import type { AnswerRow } from "./review";
import { TRAINABLE_ERRORS, type SentenceForm, type SkillType, type Traits } from "./traits";

/**
 * Learner model: who this learner is right now, replayed from the answer history on every request.
 * Nothing is stored, so each answer changes the very next choice.
 *
 * An answer is right only if everything in it is right, so the chance of success is a product of separate
 * skills: the tense, each kind of detail the sentence contains (articles, prepositions...) and vocabulary.
 * Each skill learns only from its own evidence (see evidence.ts).
 *
 * On top of that, recurring mistakes: a leaky counter per mistake type and per pair of confused tenses.
 * A mistake fills it, doing the same thing right drains it, time lets it fade.
 */

export interface Sentence {
  id: string;
  tenseId: TenseId;
  level: string;
  traits: Traits;
}

export type Pattern =
  | { kind: "error"; type: SkillType; strength: number; count: number; /** Exact words that keep being missed. */ cues: string[] }
  | { kind: "confusion"; tenses: [TenseId, TenseId]; strength: number; count: number };

/** A mistake that was recurring lately and is gone now. */
export type Fixed = { kind: "error"; type: SkillType } | { kind: "confusion"; tenses: [TenseId, TenseId] };

export interface LearnerModel {
  /** Chance that the whole answer is right, 0..1. */
  predict: (s: Sentence) => number;
  /**
   * How much there is to learn from this sentence: the weakness of the skills it uses, added up. Not limited
   * to 1: for a weak learner most sentences would reach the limit and look the same.
   */
  need: (s: Sentence, detailWeight?: number) => number;
  /** Answers given in this tense. */
  answersIn: (tenseId: TenseId) => number;
  /** Recurring mistakes that are not fixed yet, strongest first. */
  patterns: Pattern[];
  fixed: Fixed[];
  /** Success rate to aim for with the next sentence. */
  targetSuccess: number;
  /** Newest answers first. */
  recent: AnswerEvent[];
  /** Which of `recent` were sentences answered before. */
  repeats: boolean[];
}

export interface LearnerContext {
  /** CEFR level the learner chose for words: a starting guess until there are answers. */
  startLevel?: string | null;
  /** Share of right answers in the latest reference test of a tense. */
  tests?: ReadonlyMap<string, number>;
}

const DAY_MS = 86_400_000;
/** A mistake loses half of its weight after this many answers, or after this many days. */
const HALF_LIFE_ANSWERS = 20;
const HALF_LIFE_DAYS = 14;
/** How much of a mistake one right use of the same thing makes up for. */
const RELIEF = 0.4;
/** One slip is not a habit. */
const MIN_COUNT = 2;
const MIN_STRENGTH = 0.8;
/** The mistake count shown to the learner covers this many latest answers. */
export const PATTERN_WINDOW = 30;
/** What was learned or failed fades towards the average over months without practice. */
const FORGET_DAYS = 60;

const levelIndex = (level: string) => Math.max(0, (GRAMMAR_LEVELS as readonly string[]).indexOf(level));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const pairKey = (a: string, b: string) => [a, b].sort().join("|");

/** How hard it is to choose and build the tense: later tenses, questions and negatives are harder. */
export function tenseDifficulty(s: Sentence): number {
  return 0.5 * levelIndex(getCatalogEntry(s.tenseId).level) + { affirmative: 0, negative: 0.2, question: 0.35 }[s.traits.form];
}

/** How hard the words are: level and length. */
export function wordDifficulty(s: Sentence): number {
  return 0.4 * levelIndex(s.level) + 0.08 * Math.max(0, s.traits.length - 5);
}

/** One skill on a log-odds scale. Moves fast while little is known, slowly later, but never stops. */
class Skill {
  value = 0;
  seen = 0;
  constructor(private readonly first: number, private readonly last: number) {}
  update(surprise: number, weight = 1) {
    this.value += weight * (this.last + (this.first - this.last) / (1 + 0.2 * this.seen)) * surprise;
    this.seen += weight;
  }
}

const DETAIL_PRIOR = 2.3;

/** `events` oldest first; `sentences` by id (an answer to a removed sentence still counts for its tense). */
export function buildLearner(events: readonly AnswerEvent[], sentences: ReadonlyMap<string, Sentence>, now: Date, context: LearnerContext = {}): LearnerModel {
  const start = context.startLevel ? 0.5 * levelIndex(context.startLevel) : 0;
  const general = new Skill(0.5, 0.1);
  const vocabulary = new Skill(0.5, 0.15);
  const tenses = new Map<TenseId, Skill>();
  const forms = new Map<SentenceForm, Skill>();
  const details = new Map<SkillType, Skill>(TRAINABLE_ERRORS.map((t) => [t, new Skill(1, 0.35)]));
  const tenseSkill = (t: TenseId) => {
    if (!tenses.has(t)) tenses.set(t, new Skill(0.9, 0.3));
    return tenses.get(t)!;
  };
  const formSkill = (f: SentenceForm) => {
    if (!forms.has(f)) forms.set(f, new Skill(0.3, 0.1));
    return forms.get(f)!;
  };

  const tenseChance = (s: Sentence) => {
    const test = context.tests?.get(s.tenseId);
    // A finished test says something about the tense, less and less as real answers come in.
    const prior = test === undefined ? 0 : (2.5 * (test - 0.7)) / (1 + 0.15 * tenseSkill(s.tenseId).seen);
    return sigmoid(1.8 + start + prior + general.value + tenseSkill(s.tenseId).value + formSkill(s.traits.form).value - tenseDifficulty(s));
  };
  const detailChance = (t: SkillType) => sigmoid(DETAIL_PRIOR + 0.3 * start + details.get(t)!.value);
  const wordChance = (s: Sentence) => sigmoid(2.6 + start + vocabulary.value - wordDifficulty(s));

  const strength = new Map<string, number>();
  const count = new Map<string, number>();
  const cues = new Map<string, Map<string, number>>();
  const wasActive = new Set<string>();
  const countAll = new Map<string, number>();

  const known = new Set<string>();
  const repeats: boolean[] = [];
  let prev: Date | null = null;
  events.forEach((e, i) => {
    repeats.push(known.has(e.exerciseId));
    known.add(e.exerciseId);
    if (!isTenseId(e.tenseId)) return;
    const days = prev ? Math.max(0, e.createdAt.getTime() - prev.getTime()) / DAY_MS : 0;
    prev = e.createdAt;
    const fade = 0.5 ** (1 / HALF_LIFE_ANSWERS + days / HALF_LIFE_DAYS);
    for (const [k, v] of strength) strength.set(k, v * fade);
    if (days > 1) for (const skill of [...tenses.values(), ...details.values()]) skill.value *= 0.5 ** (days / FORGET_DAYS);

    const s = sentences.get(e.exerciseId);
    const ev: Evidence = readEvidence(e);
    const inWindow = i >= events.length - PATTERN_WINDOW;
    const hit = (key: string, needed: readonly string[] = []) => {
      strength.set(key, (strength.get(key) ?? 0) + 1);
      countAll.set(key, (countAll.get(key) ?? 0) + 1);
      if (inWindow) count.set(key, (count.get(key) ?? 0) + 1);
      const seen = cues.get(key) ?? new Map<string, number>();
      for (const w of new Set(needed)) seen.set(w, (seen.get(w) ?? 0) + 1);
      cues.set(key, seen);
    };

    if (ev.tense !== null && s) {
      const surprise = (ev.tense ? 1 : 0) - tenseChance(s);
      general.update(surprise, ev.tenseWeight);
      tenseSkill(e.tenseId).update(surprise, ev.tenseWeight);
      formSkill(s.traits.form).update(surprise, ev.tenseWeight);
    } else {
      tenseSkill(e.tenseId).seen += 0.5;
    }
    if (s && !ev.blank) vocabulary.update((ev.words ? 1 : 0) - wordChance(s));

    for (const type of TRAINABLE_ERRORS) {
      const failed = ev.failed.get(type);
      if (failed) {
        details.get(type)!.update(-detailChance(type));
        hit(`error:${type}`, failed);
      } else if (!ev.blank && s?.traits.trains.has(type)) {
        // Used right, even if something else in the answer was wrong.
        details.get(type)!.update(1 - detailChance(type));
        const key = `error:${type}`;
        if (strength.has(key)) strength.set(key, Math.max(0, strength.get(key)! - RELIEF));
      }
    }

    const confused = ev.confusedWith ? pairKey(e.tenseId, ev.confusedWith) : null;
    if (confused) hit(`tense:${confused}`);
    if (ev.tense) {
      for (const key of strength.keys()) {
        if (key.startsWith("tense:") && key.slice(6).split("|").includes(e.tenseId)) strength.set(key, Math.max(0, strength.get(key)! - RELIEF * ev.tenseWeight));
      }
    }
    if (inWindow) for (const [k, v] of strength) if (v >= MIN_STRENGTH && countAll.get(k)! >= MIN_COUNT) wasActive.add(k);
  });

  const last = events.at(-1)?.createdAt ?? now;
  const idle = 0.5 ** (Math.max(0, now.getTime() - last.getTime()) / DAY_MS / HALF_LIFE_DAYS);
  const active = [...strength].filter(([key, v]) => (count.get(key) ?? 0) >= MIN_COUNT && v * idle >= MIN_STRENGTH);
  const patterns = active
    .map(([key, v]): Pattern => {
      const base = { strength: v * idle, count: count.get(key)! };
      if (key.startsWith("tense:")) return { kind: "confusion", tenses: key.slice(6).split("|") as [TenseId, TenseId], ...base };
      const words = [...cues.get(key)!].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
      return { kind: "error", type: key.slice(6) as SkillType, ...base, cues: words.slice(0, 2).map(([w]) => w) };
    })
    .sort((a, b) => b.strength - a.strength);
  const activeKeys = new Set(active.map(([k]) => k));
  // Praise only for what was fixed by practice, not for what faded away.
  const fixed = [...wasActive]
    .filter((k) => !activeKeys.has(k) && idle > 0.9 && strength.get(k)! < 0.5)
    .map((k): Fixed => (k.startsWith("tense:") ? { kind: "confusion", tenses: k.slice(6).split("|") as [TenseId, TenseId] } : { kind: "error", type: k.slice(6) as SkillType }));

  const recent = events.slice(-PATTERN_WINDOW).reverse();
  // Asked for every sentence of the bank: count each skill once.
  const detail = Object.fromEntries(TRAINABLE_ERRORS.map((t) => [t, detailChance(t)])) as Record<SkillType, number>;
  return {
    predict: (s) => {
      let chance = tenseChance(s) * wordChance(s);
      for (const t of s.traits.trains) chance *= detail[t];
      return chance;
    },
    need: (s, detailWeight = 0.8) => {
      let weakness = 0;
      for (const t of s.traits.trains) weakness += 1 - detail[t];
      return 1 - tenseChance(s) + weakness * detailWeight;
    },
    answersIn: (t) => tenses.get(t)?.seen ?? 0,
    patterns,
    fixed,
    targetSuccess: targetSuccess(recent, now),
    recent,
    repeats: repeats.slice(-PATTERN_WINDOW).reverse(),
  };
}

export const SESSION_GAP_MS = 45 * 60_000;

/**
 * Learning is fastest when most, but not all, answers are right. After failures in a row the next
 * sentence gets easier, on a winning streak it gets harder. Only the current session counts.
 */
export function targetSuccess(recent: ReadonlyArray<Pick<AnswerRow, "isCorrect" | "createdAt">>, now: Date): number {
  if (!recent.length || now.getTime() - recent[0]!.createdAt.getTime() > SESSION_GAP_MS) return 0.75;
  let run = 1;
  while (run < recent.length && run < 6 && recent[run]!.isCorrect === recent[0]!.isCorrect) run++;
  if (!recent[0]!.isCorrect) return run >= 3 ? 0.92 : run === 2 ? 0.85 : 0.75;
  return run >= 6 ? 0.55 : run >= 4 ? 0.63 : 0.72;
}
