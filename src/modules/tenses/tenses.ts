export const TENSE_IDS = [
  "present_simple",
  "present_continuous",
  "present_perfect",
  "present_perfect_continuous",
  "past_simple",
  "past_continuous",
  "past_perfect",
  "past_perfect_continuous",
  "future_simple",
  "future_continuous",
  "future_perfect",
  "future_perfect_continuous",
] as const;

export type TenseId = (typeof TENSE_IDS)[number];

export type TenseGroup = "present" | "past" | "future";
export type TenseAspect = "simple" | "continuous" | "perfect" | "perfect_continuous";

export interface TenseMeta {
  id: TenseId;
  group: TenseGroup;
  aspect: TenseAspect;
  /** English name, identical in every locale. */
  name: string;
  /** Recommended learning order, 1 = first. */
  order: number;
}

const ORDER: Record<TenseId, number> = {
  present_simple: 1,
  present_continuous: 2,
  past_simple: 3,
  future_simple: 4,
  present_perfect: 5,
  past_continuous: 6,
  future_continuous: 7,
  past_perfect: 8,
  present_perfect_continuous: 9,
  future_perfect: 10,
  past_perfect_continuous: 11,
  future_perfect_continuous: 12,
};

function toMeta(id: TenseId): TenseMeta {
  const [group, ...rest] = id.split("_") as [TenseGroup, ...string[]];
  const aspect = rest.join("_") as TenseAspect;
  const name = id
    .split("_")
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(" ");
  return { id, group, aspect, name, order: ORDER[id] };
}

export const TENSES: readonly TenseMeta[] = TENSE_IDS.map(toMeta);

export function isTenseId(value: string): value is TenseId {
  return (TENSE_IDS as readonly string[]).includes(value);
}

export function getTense(id: TenseId): TenseMeta {
  return TENSES.find((t) => t.id === id)!;
}

export function tensesByLearningOrder(): TenseMeta[] {
  return [...TENSES].sort((a, b) => a.order - b.order);
}

/** Stable anchors on reference pages, used by AI feedback links (rule_ref). */
export const REFERENCE_SECTIONS = ["summary", "formula", "markers", "usage", "mistakes", "comparison"] as const;
export type ReferenceSection = (typeof REFERENCE_SECTIONS)[number];
