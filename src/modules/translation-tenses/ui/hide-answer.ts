import { normalizeAnswer } from "../normalize";

/** Blanks out the right words in an explanation while the learner is still correcting the sentence. */
export function hideWords(text: string, forms: readonly string[]): string {
  return [...forms]
    .map((f) => f.trim().replace(/[.!?]+$/, ""))
    .filter((f) => f.length > 1)
    .sort((a, b) => b.length - a.length)
    .reduce((s, f) => s.replace(new RegExp(`(?<![A-Za-z'])${f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z'])`, "gi"), "___"), text);
}

/** Splits the answer into plain and wrong pieces, by the fragments the checker quoted. */
export function markWrong(answer: string, fragments: readonly string[]): Array<{ text: string; wrong: boolean }> {
  const wrong = new Array<boolean>(answer.length).fill(false);
  const lower = answer.toLowerCase();
  for (const f of fragments) {
    const at = f.trim() ? lower.indexOf(f.trim().toLowerCase()) : -1;
    if (at >= 0) wrong.fill(true, at, at + f.trim().length);
  }
  const out: Array<{ text: string; wrong: boolean }> = [];
  [...wrong.keys()].forEach((i) => {
    const last = out.at(-1);
    if (last && last.wrong === wrong[i]) last.text += answer[i];
    else out.push({ text: answer[i]!, wrong: wrong[i]! });
  });
  return out;
}

/** Words of one piece of text: "I'll" is "i will". The ambiguous 's and 'd stay apart and match either reading. */
const words = (piece: string) => normalizeAnswer(piece).replace(/'(s|d)\b/g, " '$1").split(" ").filter(Boolean);
const SHORT: Record<string, readonly string[]> = { "'s": ["is", "has"], "'d": ["had", "would"] };
const sameWord = (a: string, b: string) => a === b || !!SHORT[a]?.includes(b) || !!SHORT[b]?.includes(a);

/** Splits the right sentence into what the learner had, in the same order, and what was missing or different. */
export function markMissed(answer: string, corrected: string): Array<{ text: string; missed: boolean }> {
  const had = words(answer);
  const pieces = corrected.split(/(\s+)/).filter(Boolean);
  const need = pieces.flatMap((piece, at) => words(piece).map((word) => ({ word, at })));
  // Longest common subsequence: common[i][j] is for the words from i and from j on.
  const common = Array.from({ length: need.length + 1 }, () => new Array<number>(had.length + 1).fill(0));
  for (let i = need.length - 1; i >= 0; i--) {
    for (let j = had.length - 1; j >= 0; j--) {
      common[i]![j] = sameWord(need[i]!.word, had[j]!) ? common[i + 1]![j + 1]! + 1 : Math.max(common[i + 1]![j]!, common[i]![j + 1]!);
    }
  }
  const missed = new Set<number>();
  let j = 0;
  need.forEach(({ word, at }, i) => {
    while (j < had.length && !sameWord(word, had[j]!) && common[i]![j + 1]! === common[i]![j]!) j++;
    if (j < had.length && sameWord(word, had[j]!)) j++;
    else missed.add(at);
  });
  const out: Array<{ text: string; missed: boolean }> = [];
  pieces.forEach((text, at) => {
    // The space between two missed words belongs to them.
    const m = missed.has(at) || (!text.trim() && missed.has(at - 1) && missed.has(at + 1));
    const last = out.at(-1);
    if (last && last.missed === m) last.text += text;
    else out.push({ text, missed: m });
  });
  return out;
}
