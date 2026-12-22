import type { LevelItem } from "./items";
import { CEFR_LEVELS, type CefrLevel } from "./levels";
import { SKILLS, type Skill } from "./skills";

/**
 * Measures ability on a continuous scale where A1 is 0..1, A2 is 1..2 and so on up to C2, 5..6.
 *
 * Every learner has a general ability and four skills scattered around it. An answer moves its own skill
 * most, and through the general ability also the other three: a good reader is more likely to write well,
 * but does not have to. Everything is kept as probabilities over a grid (Bayesian item response theory),
 * so the result comes with its own certainty.
 */

export interface Outcome {
  item: Pick<LevelItem, "skill" | "difficulty" | "steepness" | "guess">;
  /** 1 for right, 0 for wrong, between them for a dictation with a few mistakes. */
  score: number;
}

export interface Ability {
  /** Probability of each level. */
  levels: number[];
  level: CefrLevel;
  /** Expected place on the scale, 0..6, limited to the chosen level. */
  position: number;
  /** Expected place of every tested skill. */
  skills: Partial<Record<Skill, number>>;
}

const STEP = 0.25;
const GRID = Array.from({ length: 33 }, (_, i) => -1 + i * STEP);
const PRIOR_MEAN = 2.4;
const PRIOR_SD = 1.6;
/** Typical distance of one skill from the learner's general ability. */
const SKILL_SD = 0.55;
/** Even a master slips now and then: one wrong answer must not close the way up. */
const SLIP = 0.03;
const MAX_POSITION = CEFR_LEVELS.length;

const bell = (x: number, mean: number, sd: number) => Math.exp(-((x - mean) ** 2) / (2 * sd * sd));
const normalize = (p: readonly number[]) => {
  const sum = p.reduce((a, b) => a + b, 0);
  return p.map((x) => x / sum);
};
const mean = (p: readonly number[]) => p.reduce((a, x, i) => a + x * GRID[i]!, 0);
const clamp = (x: number, low: number, high: number) => Math.max(low, Math.min(high, x));

const PRIOR = normalize(GRID.map((g) => bell(g, PRIOR_MEAN, PRIOR_SD)));
/** SPREAD[g][s]: probability of the skill value s for the general ability g. */
const SPREAD = GRID.map((g) => normalize(GRID.map((s) => bell(s, g, SKILL_SD))));

export const chance = (ability: number, { difficulty, steepness, guess }: Outcome["item"]) =>
  guess + (1 - SLIP - guess) / (1 + Math.exp(-steepness * (ability - difficulty)));

const curves = new WeakMap<object, number[]>();
function curve(item: Outcome["item"]): number[] {
  let c = curves.get(item);
  if (!c) curves.set(item, (c = GRID.map((x) => chance(x, item))));
  return c;
}

/** Share of the evidence for every skill value, and what it says about the general ability. */
function evidence(outcomes: readonly Outcome[]) {
  return SKILLS.map((skill) => {
    const own = outcomes.filter((o) => o.item.skill === skill);
    const likelihood = GRID.map((_, i) =>
      own.reduce((l, { item, score }) => l * curve(item)[i]! ** score * (1 - curve(item)[i]!) ** (1 - score), 1),
    );
    const general = SPREAD.map((row) => row.reduce((a, p, s) => a + p * likelihood[s]!, 0));
    return { skill, tested: own.length > 0, likelihood, general };
  });
}

/** Probability of every value of one skill after the answers so far. */
export function skillBelief(outcomes: readonly Outcome[], skill: Skill): number[] {
  const all = evidence(outcomes);
  const own = all.find((e) => e.skill === skill)!;
  const others = PRIOR.map((p, g) => all.reduce((a, e) => (e === own ? a : a * e.general[g]!), p));
  return normalize(GRID.map((_, s) => own.likelihood[s]! * others.reduce((a, p, g) => a + p * SPREAD[g]![s]!, 0)));
}

/** Error function, Abramowitz and Stegun 7.1.26: exact to seven digits, more than enough here. */
function normalBelow(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x < 0 ? (1 - erf) / 2 : (1 + erf) / 2;
}

/** The overall level is the mean of the tested skills, as in the big English exams. */
export function measure(outcomes: readonly Outcome[]): Ability {
  const all = evidence(outcomes);
  const tested = all.filter((e) => e.tested);
  const counted = tested.length ? tested : all;
  const general = normalize(PRIOR.map((p, g) => all.reduce((a, e) => a * e.general[g]!, p)));

  const levels = CEFR_LEVELS.map(() => 0);
  let position = 0;
  general.forEach((weight, g) => {
    // For a fixed general ability the skills are independent, so their means and variances add up.
    let m = 0;
    let variance = 0;
    for (const e of counted) {
      const p = normalize(SPREAD[g]!.map((x, s) => x * e.likelihood[s]!));
      const own = mean(p);
      m += own / counted.length;
      variance += p.reduce((a, x, s) => a + x * (GRID[s]! - own) ** 2, 0) / counted.length ** 2;
    }
    const sd = Math.sqrt(variance);
    position += weight * m;
    const below = CEFR_LEVELS.map((_, i) => (i === CEFR_LEVELS.length - 1 ? 1 : normalBelow((i + 1 - m) / sd)));
    below.forEach((b, i) => (levels[i]! += weight * (b - (i ? below[i - 1]! : 0))));
  });
  const best = levels.indexOf(Math.max(...levels));
  return {
    levels,
    level: CEFR_LEVELS[best]!,
    position: clamp(position, best, best + 0.99),
    skills: Object.fromEntries(tested.map((e) => [e.skill, clamp(mean(skillBelief(outcomes, e.skill)), 0, MAX_POSITION - 0.01)])),
  };
}

export const levelAt = (position: number): CefrLevel => CEFR_LEVELS[clamp(Math.floor(position), 0, CEFR_LEVELS.length - 1)]!;

const entropy = (p: number) => (p <= 0 || p >= 1 ? 0 : -p * Math.log(p) - (1 - p) * Math.log(1 - p));

/** How much the answer to this item is expected to tell about the skill (mutual information). */
export function information(belief: readonly number[], item: Outcome["item"]): number {
  const c = curve(item);
  const right = belief.reduce((a, p, i) => a + p * c[i]!, 0);
  return entropy(right) - belief.reduce((a, p, i) => a + p * entropy(c[i]!), 0);
}
