import type { TenseId } from "@/modules/tenses/tenses";
import { SESSION_GAP_MS, type Fixed, type LearnerModel, type Pattern, type Sentence } from "./learner";
import type { SentenceReview } from "./review";
import type { SkillType } from "./traits";

/** Why this sentence was chosen; shown to the learner. */
export type PickReason =
  | { kind: "retry" }
  | { kind: "review" }
  | { kind: "error"; type: SkillType }
  | { kind: "confusion" }
  | { kind: "easier" }
  | { kind: "harder" }
  | { kind: "new" };

export interface ScoredSentence {
  sentence: Sentence;
  score: number;
  reason: PickReason;
}

/** A failed sentence comes back after this many other answers: late enough to need recall, soon enough to fix it. */
const RETRY_AFTER = 4;
/** Out of the last answers, at most this many on one mistake; then something else, so practice does not get dull. */
const DRILL_WINDOW = 4;
const DRILL_MAX = 3;
const REPEAT_WINDOW = 8;
/** targetSuccess() asks for this much only after three failures in a row. */
const RESCUE_TARGET = 0.9;
const WARM_UP = 8;
const WARM_UP_FIT = 1.5;

/**
 * How the parts of a score weigh against each other. Set by how much simulated learners know after
 * practice (simulated-learner.ts), not by taste: change them only together with that measurement.
 * - fit: closeness to the success rate to aim for; rescue: chance of success after failures in a row
 * - need: weakness of the skills a sentence uses; detail: articles, prepositions etc. against the tense
 * - drill: recurring mistakes; retry, review: failed and due sentences; repeatQuota: their share
 */
export const WEIGHTS = { fit: 0.3, rescue: 2.5, need: 3, detail: 0.8, drill: 1.5, sameWords: 0.8, retry: 1.9, review: 1.2, repeatQuota: 0.125 };
export type Weights = typeof WEIGHTS;

/** Words that say nothing about the subject of a sentence. */
const COMMON = new Set(
  "i you he she it we they me him her us them my your his its our their a an the this that these those is am are was were be been being do does did have has had will not to of in on at for from with by about and or but if when what where who why how".split(" "),
);
const topics = new WeakMap<Sentence, string[]>();
const topicWords = (s: Sentence): string[] => {
  let words = topics.get(s);
  if (!words) topics.set(s, (words = [...s.traits.words].filter((w) => !COMMON.has(w))));
  return words;
};

export function matches(p: Pattern, s: Sentence): boolean {
  return p.kind === "confusion" ? p.tenses.includes(s.tenseId) : s.traits.trains.has(p.type);
}

/** Scores every sentence for this learner at this moment. */
export function scoreSentences(params: {
  sentences: readonly Sentence[];
  byId: ReadonlyMap<string, Sentence>;
  model: LearnerModel;
  reviews: ReadonlyMap<string, SentenceReview>;
  now: Date;
  weights?: Weights;
}): ScoredSentence[] {
  const { sentences, byId, model, reviews, now, weights = WEIGHTS } = params;
  // Vary the vocabulary within a session; yesterday's words are welcome again.
  const lastWords = new Set(model.recent.slice(0, 4).filter((e) => now.getTime() - e.createdAt.getTime() < SESSION_GAP_MS).flatMap((e) => (byId.has(e.exerciseId) ? topicWords(byId.get(e.exerciseId)!) : [])));
  const lastTenses = model.recent.slice(0, 2).map((e) => e.tenseId);
  const severalTenses = new Set(sentences.map((s) => s.tenseId)).size > 1;
  const lastAt = new Map<string, { ago: number; correct: boolean }>();
  model.recent.forEach((e, ago) => {
    if (!lastAt.has(e.exerciseId)) lastAt.set(e.exerciseId, { ago, correct: e.isCorrect });
  });
  // Rare triggers teach more about a mistake than ones nearly every sentence has.
  const drills = model.patterns.slice(0, 3).map((pattern) => {
    const drilled = model.recent.slice(0, DRILL_WINDOW).filter((e) => {
      const s = byId.get(e.exerciseId);
      return s && matches(pattern, s);
    }).length;
    const share = sentences.filter((s) => matches(pattern, s)).length / Math.max(1, sentences.length);
    return { pattern, weight: Math.min(1, pattern.strength / 2) * (0.6 + 0.4 * (1 - share)) * (drilled >= DRILL_MAX ? 0.3 : 1) };
  });

  // Repeating keeps sentences in memory, but the rule is learned on new ones: repeats get a limited share.
  const repeated = model.repeats.slice(0, REPEAT_WINDOW).filter(Boolean).length;
  const repeats = repeated >= weights.repeatQuota * REPEAT_WINDOW ? 0.2 : 1;

  // After three failures in a row confidence comes first: something the learner can do. Two are common for a
  // beginner, who would otherwise be kept on easy sentences and learn less than from random ones.
  const rescue = model.targetSuccess >= RESCUE_TARGET;
  // A newcomer is not known yet: start with sentences of a fitting difficulty, turn to weak spots as they show.
  const known = Math.min(1, model.recent.length / WARM_UP);
  const fitWeight = weights.fit * known + WARM_UP_FIT * (1 - known);

  return sentences.map((s) => {
    const review = reviews.get(s.id);
    const last = lastAt.get(s.id);
    const chance = model.predict(s);
    const fit = Math.exp(-((chance - model.targetSuccess) ** 2) / (2 * 0.16 ** 2));
    let reason: PickReason = rescue ? { kind: "easier" } : model.targetSuccess <= 0.68 ? { kind: "harder" } : { kind: "new" };
    let memory: number;

    if (last && !last.correct && last.ago < RETRY_AFTER) {
      memory = -4;
    } else if (last && !last.correct) {
      memory = weights.retry * repeats;
      reason = { kind: "retry" };
    } else if (!review) {
      memory = 0.5 + 0.5 / Math.sqrt(1 + model.answersIn(s.tenseId));
    } else if (review.dueAt <= now) {
      const overdueDays = (now.getTime() - review.dueAt.getTime()) / 86_400_000;
      memory = (weights.review + Math.min(0.5, overdueDays * 0.05)) * repeats;
      reason = { kind: "review" };
    } else {
      // Known and not due: only when nothing else is left, the soonest first.
      const daysLeft = (review.dueAt.getTime() - now.getTime()) / 86_400_000;
      memory = -2.5 - Math.min(1, daysLeft / 120);
    }

    let drill = 0;
    if (memory > 0) {
      for (const d of drills) {
        if (!matches(d.pattern, s)) continue;
        // Confused tenses are told apart by alternating them.
        const contrast = d.pattern.kind === "confusion" && lastTenses[0] === s.tenseId ? 0.6 : 1;
        // The exact article or preposition that keeps being missed beats just any.
        const exact = d.pattern.kind === "error" && d.pattern.cues.length > 0 && !d.pattern.cues.some((w) => s.traits.words.has(w)) ? 0.6 : 1;
        const value = weights.drill * d.weight * contrast * exact;
        if (value > drill) {
          drill = value;
          if (reason.kind !== "retry" && reason.kind !== "review") reason = d.pattern.kind === "error" ? { kind: "error", type: d.pattern.type } : { kind: "confusion" };
        }
      }
    }

    const own = topicWords(s);
    const sameWords = own.length ? (weights.sameWords * own.filter((w) => lastWords.has(w)).length) / own.length : 0;
    const monotony = severalTenses ? lastTenses.filter((t) => t === s.tenseId).length * 0.3 : 0;
    return { sentence: s, score: (rescue ? weights.rescue * chance : fitWeight * fit) + (rescue ? 0.3 : known) * (weights.need * model.need(s, weights.detail) + drill) + memory - monotony - sameWords, reason };
  });
}

const POOL = 8;
const TEMPERATURE = 0.18;

/** Picks among the best few, better ones more often: the choice stays sensible but not predictable. */
export function choose(scored: readonly ScoredSentence[], random: () => number): ScoredSentence | null {
  if (!scored.length) return null;
  // Equal scores are common for new sentences: break ties at random, not by bank order.
  const pool = scored
    .map((x) => ({ x, tie: random() }))
    .sort((a, b) => b.x.score - a.x.score || a.tie - b.tie)
    .slice(0, POOL)
    .map((p) => p.x);
  const best = pool[0]!.score;
  const weights = pool.map((x) => Math.exp((x.score - best) / TEMPERATURE));
  let r = random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= weights[i]!) < 0) return pool[i]!;
  return pool[0]!;
}

/** Mistakes worth telling the learner about, only for what can be practised now. */
export function focusOf<T extends Fixed>(patterns: readonly T[], tenseIds: readonly TenseId[]): T[] {
  return patterns.filter((p) => p.kind === "error" || p.tenses.some((t) => tenseIds.includes(t))).slice(0, 2);
}
