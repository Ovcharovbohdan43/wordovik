import { matchesAccepted, normalizeAnswer } from "@/modules/translation-tenses/normalize";
import { editDistance } from "@/modules/words/answer";
import type { LevelItem } from "./items";
import { GAP } from "./skills";

const NUMBERS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
/** Letters needed before one wrong letter counts as a slip of the pen. */
const LONG_WORD = 5;
const SLIP_COST = 0.25;
/** Half of the words right is still no understanding: the score starts there. */
const FLOOR = 0.5;

const words = (s: string) =>
  normalizeAnswer(s.replace(/[-\u2010-\u2015]/g, " "))
    .split(" ")
    .filter(Boolean)
    .map((w) => NUMBERS[Number(w)] ?? w);

const cost = (a: string, b: string) => (a === b ? 0 : Math.min(a.length, b.length) >= LONG_WORD && editDistance(a, b, 1) <= 1 ? SLIP_COST : 1);

/** Compares a dictation word by word; the words that were heard wrong or missed are marked. */
export function compareDictation(said: string, written: string): { score: number; marks: boolean[] } {
  const a = words(said);
  const b = words(written);
  const d = Array.from({ length: a.length + 1 }, (_, i) => Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost(a[i - 1]!, b[j - 1]!));
  const marks = a.map(() => false);
  for (let i = a.length, j = b.length; i > 0 && j > 0; ) {
    const c = cost(a[i - 1]!, b[j - 1]!);
    if (d[i]![j] === d[i - 1]![j - 1]! + c) {
      marks[i - 1] = c < 1;
      i--;
      j--;
    } else if (d[i]![j] === d[i - 1]![j]! + 1) i--;
    else j--;
  }
  const accuracy = 1 - d[a.length]![b.length]! / a.length;
  return { score: Math.max(0, (accuracy - FLOOR) / (1 - FLOOR)), marks };
}

/** Joins "He 's" back into one word. */
const tight = (s: string) => s.replace(/\s+(['\u2019])/g, "$1");

/** 1 is right, 0 is wrong; a dictation can be in between. `null` is "I don't know". */
export function grade(item: LevelItem, answer: string | null): number {
  if (answer === null || !answer.trim()) return 0;
  if (item.kind === "choice") return Number(answer === item.answer);
  if (item.kind === "dictation") return compareDictation(item.answer, answer).score;
  // Some people type the whole sentence instead of the missing part.
  const whole = item.accepted.map((a) => item.text.replace(GAP, a));
  return Number(matchesAccepted(tight(answer), [...item.accepted, ...whole].map(tight)));
}
