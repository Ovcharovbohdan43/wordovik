/** Client-safe shapes shared by the library API and UI. */
import type { Locale } from "@/i18n/locales";
import type { WordLevel } from "@/modules/words/levels";

export interface LibraryText {
  id: string;
  level: WordLevel;
  title: string;
  about: Record<Locale, string>;
  paragraphs: string[];
}

export interface Cue {
  /** Seconds from the start of the video. */
  start: number;
  end: number;
  text: string;
}

export interface LibraryVideo {
  id: string;
  level: WordLevel;
  title: string;
  about: Record<Locale, string>;
  /** Whole seconds. */
  duration: number;
  sources: Array<{ src: string; type: string; media?: string }>;
  poster: string;
  credit: string;
  license: string;
  /** Page of the original. */
  sourceUrl: string;
}

/** A subtitle line whose pieces know which full sentence they belong to. */
export interface PreparedCue {
  start: number;
  end: number;
  parts: Array<{ text: string; sentence: number }>;
}

/** Word in lowercase -> IPA. */
export type Phonetics = Record<string, string>;

/** One dictionary word the tapped form may come from. */
export interface LookupEntry {
  id: string;
  lemma: string;
  pos: string;
  level: string;
  phonetic: string | null;
  audioUrl: string | null;
  translations: string[];
  /** Already in the learner's dictionary. */
  mine: boolean;
}

export interface LookupResult {
  /** Translation of the word as it is used in the sentence. Null when the translator failed. */
  translation: string | null;
  /** Why there is no translation. */
  translationError: string | null;
  entries: LookupEntry[];
}

export const MAX_SENTENCE_CHARS = 1000;
