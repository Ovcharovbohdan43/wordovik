/** Client-safe shapes shared by the words API and UI. */
import type { WordLevel } from "./levels";

export interface SessionWord {
  id: string;
  lemma: string;
  pos: string;
  level: string;
  phonetic: string | null;
  audioUrl: string | null;
  audioLicense: string | null;
  audioSourceUrl: string | null;
  example: string;
  translations: string[];
  exampleTranslation: string;
}

/** forward: English word, pick the translation. reverse: translation, pick the English word. typed: translation, type the word. */
export type QuizDirection = "forward" | "reverse" | "typed";

export type SessionItem =
  | { kind: "intro"; wordId: string }
  | { kind: "quiz"; wordId: string; direction: "forward" | "reverse"; options: string[]; answer: number }
  | { kind: "typed"; wordId: string };

export interface WordSessionData {
  words: Record<string, SessionWord>;
  items: SessionItem[];
  newCount: number;
  reviewCount: number;
  /** Set when the learner's level ran out of new words and they moved up to this level. */
  levelUp: WordLevel | null;
}

export interface WordsOverview {
  level: WordLevel;
  dueCount: number;
  newLeftToday: number;
  newPerDay: number;
  /** Unseen words remain: the learner may take an extra batch beyond the daily norm. */
  moreAvailable: boolean;
  learnedCount: number;
  learningCount: number;
  levelTotal: number;
  levelSeen: number;
  reviewedToday: number;
  streak: number;
  /** Every word of the level has been started: new words come from this level next (null after the last level). */
  nextLevel: WordLevel | null;
  levelComplete: boolean;
  /** Every word in the learner's dictionary (level words met and own words). */
  myWordsCount: number;
  /** Curated words in the database, live: grows when new dictionaries are imported. */
  totalWords: number;
  wordsByLevel: Record<WordLevel, number>;
}

export interface ReviewResult {
  stage: number;
  dueAt: string;
  learned: boolean;
}

export type MyWordStatus = "new" | "learning" | "learned";

export interface MyWord {
  id: string;
  lemma: string;
  pos: string;
  level: string;
  phonetic: string | null;
  audioUrl: string | null;
  translations: string[];
  status: MyWordStatus;
  stage: number;
  dueAt: string;
  origin: "level" | "user";
}

/** What a learner can say is wrong with a word card. */
export const WORD_REPORT_REASONS = ["translation", "example", "audio", "other"] as const;
export type WordReportReason = (typeof WORD_REPORT_REASONS)[number];
export const WORD_REPORT_COMMENT_MAX = 500;
