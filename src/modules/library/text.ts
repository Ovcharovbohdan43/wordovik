import type { Cue, PreparedCue } from "./types";

/** A word with its apostrophes and hyphens: don't, x-ray, station's. */
const WORD = /[A-Za-z\u00C0-\u024F]+(?:['\u2019][A-Za-z]+)*(?:-[A-Za-z]+(?:['\u2019][A-Za-z]+)*)*/g;

export interface Token {
  text: string;
  word: boolean;
}

/** Splits text into words and everything between them. Joined back together the tokens give the same text. */
export function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  let at = 0;
  for (const m of text.matchAll(WORD)) {
    if (m.index > at) tokens.push({ text: text.slice(at, m.index), word: false });
    tokens.push({ text: m[0], word: true });
    at = m.index + m[0].length;
  }
  if (at < text.length) tokens.push({ text: text.slice(at), word: false });
  return tokens;
}

/** The form words are looked up by: lowercase, straight apostrophes. */
export const wordKey = (word: string) => word.replace(/\u2019/g, "'").toLowerCase();

/** The segmenter ends a sentence after these. */
const ABBREVIATION = /\b(?:Dr|Mr|Mrs|Ms|St|vs|No|approx)\.\s*$/;

/** Sentences with their trailing spaces: joined back together they give the same text. */
export function splitSentences(text: string): string[] {
  const out: string[] = [];
  for (const { segment } of new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)) {
    const last = out.at(-1);
    if (last !== undefined && ABBREVIATION.test(last)) out[out.length - 1] = last + segment;
    else out.push(segment);
  }
  return out;
}

/**
 * Subtitles break sentences anywhere. This finds the full sentence behind every piece of every line,
 * so a word is translated in its context and "translate the sentence" never gets half of one.
 */
export function prepareCues(cues: readonly Cue[]): { cues: PreparedCue[]; sentences: string[] } {
  const sentences = splitSentences(cues.map((c) => c.text).join(" "));
  const prepared: PreparedCue[] = [];
  let sentence = 0;
  let left = sentences[0]?.length ?? 0;
  const take = (text: string) => {
    const parts: PreparedCue["parts"] = [];
    let rest = text;
    while (rest) {
      while (left === 0 && sentence < sentences.length - 1) left = sentences[++sentence]!.length;
      const piece = left > 0 ? rest.slice(0, left) : rest;
      parts.push({ text: piece, sentence });
      left = Math.max(0, left - piece.length);
      rest = rest.slice(piece.length);
    }
    return parts;
  };
  cues.forEach((c, i) => {
    prepared.push({ start: c.start, end: c.end, parts: take(c.text) });
    // The space that joined this line to the next one.
    if (i < cues.length - 1) take(" ");
  });
  return { cues: prepared, sentences: sentences.map((s) => s.trim()) };
}

export const countWords = (text: string) => tokenize(text).filter((t) => t.word).length;

/** Reading time for a learner, slower than a native speaker's. */
export const readingMinutes = (words: number) => Math.max(1, Math.round(words / 110));
