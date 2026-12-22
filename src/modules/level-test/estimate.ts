import { CEFR_LEVELS, type CefrLevel } from "./levels";

export interface Outcome {
  level: CefrLevel;
  correct: boolean;
}

/** How common each level is among people who take the test, before any answer. */
const PRIOR = [0.2, 0.22, 0.22, 0.18, 0.12, 0.06];
/** Chance to hit the right one of four without knowing it ("I don't know" makes it rarer). */
const GUESS = 0.2;
const STEEPNESS = 1.6;
/** At their own level people answer about four questions of five. */
const COMFORT = 0.8;

const index = (level: CefrLevel) => CEFR_LEVELS.indexOf(level);

export const chance = (learner: CefrLevel, item: CefrLevel) =>
  GUESS + (1 - GUESS) / (1 + Math.exp(-STEEPNESS * (index(learner) - index(item) + COMFORT)));

const normalize = (p: number[]) => {
  const sum = p.reduce((a, b) => a + b, 0);
  return p.map((x) => x / sum);
};
const update = (p: readonly number[], { level, correct }: Outcome) =>
  normalize(p.map((x, i) => x * (correct ? chance(CEFR_LEVELS[i]!, level) : 1 - chance(CEFR_LEVELS[i]!, level))));
const entropy = (p: readonly number[]) => -p.reduce((a, x) => a + (x > 0 ? x * Math.log(x) : 0), 0);

/** Probability of every level after the answers so far. */
export const posterior = (answers: readonly Outcome[]): number[] => answers.reduce<number[]>(update, PRIOR);

/** The middle of the distribution: the mistake, if any, is small rather than rare. */
export function estimateLevel(answers: readonly Outcome[]): CefrLevel {
  let sum = 0;
  const i = posterior(answers).findIndex((x) => (sum += x) >= 0.5);
  return CEFR_LEVELS[i === -1 ? CEFR_LEVELS.length - 1 : i]!;
}

/** Levels of the next question, the most telling one first. */
export function nextLevels(answers: readonly Outcome[]): CefrLevel[] {
  const p = posterior(answers);
  const expected = (level: CefrLevel) => {
    const right = p.reduce((a, x, i) => a + x * chance(CEFR_LEVELS[i]!, level), 0);
    return right * entropy(update(p, { level, correct: true })) + (1 - right) * entropy(update(p, { level, correct: false }));
  };
  return CEFR_LEVELS.map((level) => ({ level, e: expected(level) }))
    .sort((a, b) => a.e - b.e)
    .map((x) => x.level);
}
