import type { TenseId } from "@/modules/tenses/tenses";
import type { ErrorType } from "./schema";

/** Sentences in one set: half of the daily goal, about five minutes. */
export const SET_SIZE = 10;

export interface SetAnswer {
  tenseId: TenseId;
  correct: boolean;
  errors: ErrorType[];
  /** The learner put the sentence right afterwards. */
  fixed: boolean;
}

export interface SetSummary {
  right: number;
  total: number;
  fixed: number;
  /** The kind of mistake met in the most sentences, if in more than one. */
  repeated: { type: ErrorType; count: number } | null;
  /** Tenses with every sentence right. */
  strong: TenseId[];
  /** Tenses with mistakes, the most of them first. */
  weak: TenseId[];
}

export function summarize(answers: readonly SetAnswer[]): SetSummary {
  const types = new Map<ErrorType, number>();
  const failed = new Map<TenseId, number>();
  for (const a of answers) {
    for (const type of new Set(a.errors)) types.set(type, (types.get(type) ?? 0) + 1);
    if (!a.correct) failed.set(a.tenseId, (failed.get(a.tenseId) ?? 0) + 1);
  }
  const [top] = [...types].sort((a, b) => b[1] - a[1]);
  return {
    right: answers.filter((a) => a.correct).length,
    total: answers.length,
    fixed: answers.filter((a) => a.fixed).length,
    repeated: top && top[1] > 1 ? { type: top[0], count: top[1] } : null,
    strong: [...new Set(answers.map((a) => a.tenseId))].filter((id) => !failed.has(id)),
    weak: [...failed].sort((a, b) => b[1] - a[1]).map(([id]) => id),
  };
}
