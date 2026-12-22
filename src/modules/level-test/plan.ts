import { information, measure, skillBelief, type Outcome } from "./ability";
import { LEVEL_ITEMS, type LevelItem, type Pool } from "./items";
import { SKILLS, type Skill } from "./skills";

/** Order of the test. A slot is one task; a passage or a talk comes with all its questions. */
const SLOTS: Record<Skill, readonly Pool[]> = {
  language: ["grammar", "vocabulary", "grammar", "vocabulary", "grammar", "vocabulary", "grammar", "vocabulary", "grammar", "vocabulary"],
  reading: ["passage", "passage", "passage"],
  // Single sentences first: they find the level for the talks.
  listening: ["clip", "dictation", "clip", "dictation", "talk", "talk"],
  writing: ["cloze", "rewrite", "cloze", "rewrite", "cloze", "rewrite", "cloze"],
};
const QUESTIONS_PER_GROUP = 3;
const sizeOf = (pool: Pool) => (pool === "passage" || pool === "talk" ? QUESTIONS_PER_GROUP : 1);
/** The plan task by task. */
const poolsOf = (skill: Skill) => SLOTS[skill].flatMap((pool) => Array<Pool>(sizeOf(pool)).fill(pool));

export const SECTION_LENGTH = Object.fromEntries(
  SKILLS.map((s) => [s, poolsOf(s).length]),
) as Record<Skill, number>;
export const LEVEL_TEST_LENGTH = SKILLS.reduce((n, s) => n + SECTION_LENGTH[s], 0);

/** One of the best few is taken at random: two people sitting next to each other get different tests. */
const CHOICE = 3;
/** A task seen in an earlier run may be remembered, so it is worth less. */
const SEEN_WORTH = 0.35;

/** Close to the border of two levels a few more tasks decide, until the test is this sure. */
const MAX_EXTRA = 6;
const SURE = 0.75;

/** One task that was already shown. */
export interface Step {
  item: LevelItem;
  score?: number;
  /** "I can't listen now": the rest of the section is left out. */
  skipped?: boolean;
}

const answered = (steps: readonly Step[]): Outcome[] => steps.flatMap(({ item, score }) => (score === undefined ? [] : [{ item, score }]));

/** The next task, or null when the test is over. */
export function nextItem(steps: readonly Step[], seen: ReadonlySet<string>, random: () => number): LevelItem | null {
  const last = steps.at(-1);
  if (last?.item.group && !last.skipped) {
    const used = new Set(steps.map((s) => s.item.id));
    const same = LEVEL_ITEMS.find((i) => i.group === last.item.group && !used.has(i.id));
    if (same) return same;
  }
  for (const skill of SKILLS) {
    const own = steps.filter((s) => s.item.skill === skill);
    if (own.length >= SECTION_LENGTH[skill] || own.some((s) => s.skipped)) continue;
    return choose(poolsOf(skill)[own.length]!, skill, steps, seen, random);
  }
  if (extraSteps(steps) >= MAX_EXTRA || Math.max(...measure(answered(steps)).levels) >= SURE) return null;
  return tieBreaker(steps, seen);
}

/** Any single task, of any tested skill, that tells the most. */
function tieBreaker(steps: readonly Step[], seen: ReadonlySet<string>): LevelItem | null {
  const outcomes = answered(steps);
  const used = new Set(steps.map((s) => s.item.id));
  let best: LevelItem | null = null;
  let most = 0;
  for (const skill of SKILLS) {
    if (steps.some((s) => s.item.skill === skill && s.skipped)) continue;
    const belief = skillBelief(outcomes, skill);
    for (const item of LEVEL_ITEMS) {
      if (item.skill !== skill || item.group || used.has(item.id)) continue;
      const worth = information(belief, item) * (seen.has(item.id) ? SEEN_WORTH : 1);
      if (worth > most) [best, most] = [item, worth];
    }
  }
  return best;
}

function choose(pool: Pool, skill: Skill, steps: readonly Step[], seen: ReadonlySet<string>, random: () => number): LevelItem {
  const belief = skillBelief(answered(steps), skill);
  const used = new Set(steps.map((s) => s.item.id));
  // A passage or a talk is worth the sum of its questions.
  const groups = new Map<string, { first: LevelItem; worth: number }>();
  for (const item of LEVEL_ITEMS) {
    if (item.pool !== pool || used.has(item.id)) continue;
    const key = item.group ?? item.id;
    const group = groups.get(key) ?? { first: item, worth: 0 };
    group.worth += information(belief, item) * (seen.has(item.id) ? SEEN_WORTH : 1);
    groups.set(key, group);
  }
  const best = [...groups.values()].sort((a, b) => b.worth - a.worth).slice(0, sizeOf(pool) > 1 ? 2 : CHOICE);
  // Far weaker tasks are not worth the variety.
  const close = best.filter((g) => g.worth >= best[0]!.worth * 0.8);
  return close[Math.floor(random() * close.length)]!.first;
}

/** Tasks of the fixed plan; a skipped section ends where it was left. */
const plannedSteps = (steps: readonly Step[]) =>
  SKILLS.reduce((n, skill) => {
    const skippedAt = steps.filter((s) => s.item.skill === skill).findIndex((s) => s.skipped);
    return n + (skippedAt < 0 ? SECTION_LENGTH[skill] : skippedAt + 1);
  }, 0);

/** Tie-breaking tasks shown so far. */
export const extraSteps = (steps: readonly Step[]) => Math.max(0, steps.length - plannedSteps(steps));

/** Number of tasks in this run as far as it is known now. */
export const totalSteps = (steps: readonly Step[]) => Math.max(steps.length, plannedSteps(steps));

export const outcomesOf = answered;
