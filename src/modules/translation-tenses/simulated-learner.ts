import { TENSE_IDS, type TenseId } from "@/modules/tenses/tenses";
import type { AnswerEvent } from "./evidence";
import { tenseDifficulty, wordDifficulty, type Sentence } from "./learner";
import { TRAINABLE_ERRORS, type SkillType } from "./traits";

/**
 * A made-up learner to measure sentence selection with. Knows each skill to some degree, makes mistakes
 * accordingly, learns from practice and forgets over time. The rules differ from the learner model on
 * purpose (knowledge as a share, not log-odds), so the model cannot win by agreeing with itself.
 */
export interface Profile {
  name: string;
  tense: number;
  details: number;
  words: number;
  weakTenses?: Partial<Record<TenseId, number>>;
  weakDetails?: Partial<Record<SkillType, number>>;
  /** Uses the second tense instead of the first. */
  confuses?: [TenseId, TenseId];
}

export const PROFILES: Profile[] = [
  { name: "beginner", tense: 0.55, details: 0.8, words: 0.8 },
  { name: "drops articles", tense: 0.8, details: 0.92, words: 0.9, weakDetails: { article: 0.35 } },
  { name: "loses prepositions and order", tense: 0.8, details: 0.92, words: 0.9, weakDetails: { preposition: 0.45, word_order: 0.4 } },
  { name: "mixes up two tenses", tense: 0.85, details: 0.94, words: 0.92, weakTenses: { present_perfect: 0.25, past_simple: 0.6 }, confuses: ["present_perfect", "past_simple"] },
  { name: "one weak tense", tense: 0.88, details: 0.95, words: 0.95, weakTenses: { past_continuous: 0.3 } },
  { name: "strong", tense: 0.93, details: 0.96, words: 0.96 },
];

export function rng(seed: number) {
  let x = seed;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class SimulatedLearner {
  private readonly tense = new Map<TenseId, number>();
  private readonly detail = new Map<SkillType, number>();
  private readonly seen = new Map<string, number>();
  constructor(
    private readonly profile: Profile,
    private readonly random: () => number,
  ) {
    for (const t of TENSE_IDS) this.tense.set(t, profile.weakTenses?.[t] ?? profile.tense);
    for (const d of TRAINABLE_ERRORS) this.detail.set(d, profile.weakDetails?.[d] ?? profile.details);
  }

  private parts(s: Sentence) {
    return {
      tense: this.tense.get(s.tenseId)! ** (1 + 0.25 * tenseDifficulty(s)),
      details: [...s.traits.trains].map((d) => [d, this.detail.get(d)!] as const),
      words: this.profile.words ** (0.6 + wordDifficulty(s)),
    };
  }

  /** True chance of a fully right answer. */
  chance(s: Sentence): number {
    const p = this.parts(s);
    return p.details.reduce((a, [, k]) => a * k, p.tense * p.words);
  }

  /** Expected growth of knowledge from this sentence, known only inside the simulation. */
  value(s: Sentence): number {
    const p = this.parts(s);
    const fresh = Math.max(0.3, 0.7 ** (this.seen.get(s.id) ?? 0));
    const t = this.tense.get(s.tenseId)!;
    return fresh * (p.details.reduce((a, [, k]) => a + 0.65 * (1 - k) * (1 - k), 0) + (1 - p.tense) * (1 - t) / 3);
  }

  /** Average true chance over an exam. */
  exam(sentences: readonly Sentence[]): number {
    return sentences.reduce((a, s) => a + this.chance(s), 0) / sentences.length;
  }

  answer(s: Sentence, at: Date): AnswerEvent {
    const p = this.parts(s);
    const tenseOk = this.random() < p.tense;
    const failed = p.details.filter(([, k]) => this.random() >= k).map(([d]) => d);
    const wordsOk = this.random() < p.words;
    // Feedback after a mistake teaches most; a right answer strengthens a little. Too many mistakes at once teach less.
    const overload = Math.max(0.3, 1 - 0.25 * (failed.length + Number(!tenseOk) + Number(!wordsOk) - 1));
    // The same sentence again is partly remembered as a whole and teaches the rule less.
    const times = this.seen.get(s.id) ?? 0;
    this.seen.set(s.id, times + 1);
    const fresh = Math.max(0.3, 0.7 ** times);
    const learn = (k: number, ok: boolean) => k + (ok ? 0.02 : 0.1 * overload) * fresh * (1 - k);
    this.tense.set(s.tenseId, learn(this.tense.get(s.tenseId)!, tenseOk));
    for (const [d, k] of p.details) this.detail.set(d, learn(k, !failed.includes(d)));

    const other = this.profile.confuses?.includes(s.tenseId) ? this.profile.confuses.find((t) => t !== s.tenseId)! : null;
    return {
      exerciseId: s.id,
      tenseId: s.tenseId,
      createdAt: at,
      isCorrect: tenseOk && wordsOk && !failed.length,
      usedTense: tenseOk ? s.tenseId : other,
      errors: [...(tenseOk ? [] : ["wrong_tense"]), ...failed, ...(wordsOk ? [] : ["vocabulary"])].map((type) => ({ type, wrong: "", right: "" })),
    };
  }

  /** A day without practice. */
  sleep() {
    for (const map of [this.tense, this.detail] as Map<string, number>[]) for (const [k, v] of map) map.set(k, v - 0.01 * v);
  }
}
