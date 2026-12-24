import data from "@/content/library/phonetics.json";
import { tokenize, wordKey } from "./text";
import type { Phonetics } from "./types";

const PHONETICS: Phonetics = data;

/** Transcription of a word from the library, made offline from the CMU Pronouncing Dictionary. */
export const phoneticOf = (word: string): string | null => PHONETICS[wordKey(word)] ?? null;

/** Only the transcriptions a page needs, to show them without a request. */
export function phoneticsFor(texts: readonly string[]): Phonetics {
  const out: Phonetics = {};
  for (const text of texts) {
    for (const t of tokenize(text)) {
      const key = wordKey(t.text);
      if (t.word && PHONETICS[key]) out[key] = PHONETICS[key];
    }
  }
  return out;
}
