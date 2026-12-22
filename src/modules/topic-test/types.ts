import type { TenseId } from "@/modules/tenses/tenses";

/** What the browser gets: no answers. */
export type PublicQuestion =
  | { kind: "correct" | "mistake"; options: string[] }
  | { kind: "tense"; tenseId: TenseId; options: string[] }
  | { kind: "build"; prompt: string; tiles: string[] };

export interface TestState {
  id: string;
  questions: PublicQuestion[];
  /** Results of the questions answered so far: a test can be continued. */
  results: boolean[];
  /** Right answers needed to pass. */
  needed: number;
}

export interface AnswerResult {
  correct: boolean;
  rightAnswer: string;
  /** The mistaken sentence put right, when the question was to find it. */
  correction: string | null;
  /** Why: only for questions made from typical mistakes. */
  explanation: string | null;
  finished: boolean;
  passed: boolean;
}

export interface TopicStatuses {
  learned: string[];
  inProgress: string[];
}
