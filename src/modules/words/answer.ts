/** Checks a typed answer against the English word. Client-safe (used in the session UI). */

export type TypedVerdict = "correct" | "typo" | "wrong";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\u2019`]/g, "'")
    .replace(/[^a-z' -]/g, "")
    .replace(/^(to|a|an|the)\s+/, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Levenshtein distance, stopping early once it exceeds `max`. */
export function editDistance(a: string, b: string, max = 2): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
      rowMin = Math.min(rowMin, cur[j]!);
    }
    if (rowMin > max) return max + 1;
    prev = cur;
  }
  return prev[b.length]!;
}

/**
 * Case, articles, "to" before verbs and spacing around hyphens are ignored. One slip in a word of
 * five or more letters counts as known (the learner sees the correct spelling).
 */
export function checkTyped(input: string, lemma: string): TypedVerdict {
  const given = normalize(input);
  const target = normalize(lemma);
  if (!given) return "wrong";
  const loose = (s: string) => s.replace(/[\s-]/g, "");
  if (given === target || loose(given) === loose(target)) return "correct";
  return target.length >= 5 && editDistance(given, target, 1) <= 1 ? "typo" : "wrong";
}
