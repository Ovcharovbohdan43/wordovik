import { getTense, TENSES, tensesByLearningOrder, type TenseId, type TenseMeta } from "@/modules/tenses/tenses";

const OPTIONS = 4;

/** How easily two tenses are confused: the same time or the same aspect is a closer call. */
function closeness(a: TenseMeta, b: TenseMeta): number {
  return (a.group === b.group ? 2 : 0) + (a.aspect === b.aspect ? 1 : 0);
}

/** Four tenses to choose from, the right one among the ones learners really mix up, in learning order. */
export function tenseOptions(target: TenseId, random: () => number = Math.random): TenseMeta[] {
  const right = getTense(target);
  const wrong = TENSES.filter((t) => t.id !== target)
    .map((t) => ({ t, rank: closeness(right, t) + random() * 2 }))
    .sort((a, b) => b.rank - a.rank)
    .slice(0, OPTIONS - 1)
    .map((x) => x.t.id);
  return tensesByLearningOrder().filter((t) => t.id === target || wrong.includes(t.id));
}
