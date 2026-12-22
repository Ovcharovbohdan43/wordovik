import { tensesByLearningOrder, type TenseId } from "@/modules/tenses/tenses";
import type { WordLevel } from "@/modules/words/levels";

/** All CEFR levels: the test goes one step above the word lists, which end at C1. */
export const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"] as const;
export type CefrLevel = (typeof CEFR_LEVELS)[number];

export const isCefrLevel = (value: unknown): value is CefrLevel => (CEFR_LEVELS as readonly unknown[]).includes(value);

/** Word lists and sentences to study from. */
export const studyLevel = (level: CefrLevel): WordLevel => (level === "C2" ? "C1" : level);

/** How many tenses, in learning order, a learner of this level practises first. */
const TENSE_COUNT: Record<CefrLevel, number> = { A1: 3, A2: 5, B1: 8, B2: 10, C1: 12, C2: 12 };

export const tensesForLevel = (level: CefrLevel | null): TenseId[] =>
  tensesByLearningOrder()
    .slice(0, level ? TENSE_COUNT[level] : 4)
    .map((t) => t.id);
