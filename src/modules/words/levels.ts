/** CEFR levels the vocabulary covers. C2 is out of scope: it is mostly rare and domain words. */
export const WORD_LEVELS = ["A1", "A2", "B1", "B2", "C1"] as const;
export type WordLevel = (typeof WORD_LEVELS)[number];

export function isWordLevel(value: unknown): value is WordLevel {
  return typeof value === "string" && (WORD_LEVELS as readonly string[]).includes(value);
}

export const PARTS_OF_SPEECH = [
  "noun",
  "verb",
  "adjective",
  "adverb",
  "preposition",
  "pronoun",
  "conjunction",
  "determiner",
  "number",
  "interjection",
] as const;
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];
