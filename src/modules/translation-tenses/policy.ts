import type { TenseId } from "@/modules/tenses/tenses";
import type { LearnerModel, Pattern, Sentence } from "./learner";
import type { ErrorType } from "./schema";
import type { SentenceReview } from "./review";

/** Why this sentence was chosen; shown to the learner. */
export type PickReason =
  | { kind: "retry" }
  | { kind: "review" }
  | { kind: "error"; type: ErrorType }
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
}): ScoredSentence[] {
  const { sentences, byId, model, reviews, now } = params;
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

  return sentences.map((s) => {
    const review = reviews.get(s.id);
    const last = lastAt.get(s.id);
    const chance = model.predict(s);
    const fit = Math.exp(-((chance - model.targetSuccess) ** 2) / (2 * 0.16 ** 2));
    let reason: PickReason = model.targetSuccess >= 0.86 ? { kind: "easier" } : model.targetSuccess <= 0.68 ? { kind: "harder" } : { kind: "new" };
    let memory: number;

    if (last && !last.correct && last.ago < RETRY_AFTER) {
      memory = -4;
    } else if (last && !last.correct) {
      memory = 1.9;
      reason = { kind: "retry" };
    } else if (!review) {
      memory = 0.5 + 0.5 / Math.sqrt(1 + model.answersIn(s.tenseId));
    } else if (review.dueAt <= now) {
      const overdueDays = (now.getTime() - review.dueAt.getTime()) / 86_400_000;
      memory = 1.2 + Math.min(0.5, overdueDays * 0.05);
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
        const value = 2.3 * d.weight * contrast;
        if (value > drill) {
          drill = value;
          if (reason.kind !== "retry" && reason.kind !== "review") reason = d.pattern.kind === "error" ? { kind: "error", type: d.pattern.type } : { kind: "confusion" };
        }
      }
    }

    const monotony = severalTenses ? lastTenses.filter((t) => t === s.tenseId).length * 0.3 : 0;
    return { sentence: s, score: 1.2 * fit + memory + drill - monotony, reason };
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
export function focusOf(patterns: readonly Pattern[], tenseIds: readonly TenseId[]): Pattern[] {
  return patterns.filter((p) => p.kind === "error" || p.tenses.some((t) => tenseIds.includes(t))).slice(0, 2);
}
