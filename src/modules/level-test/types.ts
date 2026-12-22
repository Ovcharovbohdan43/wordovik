import type { CefrLevel } from "./levels";

export interface LevelQuestion {
  /** Difficulty of the question: decides which fox asks it. */
  level: CefrLevel;
  text: string;
  options: string[];
}

export interface LevelResult {
  level: CefrLevel;
  right: number;
  /** Sentences that went wrong, with the right words. */
  mistakes: Array<{ text: string; answer: string }>;
}

export interface LevelTestState {
  id: string;
  /** Questions answered so far. */
  answered: number;
  total: number;
  question: LevelQuestion | null;
  result: LevelResult | null;
}
