const CONTRACTIONS: Array<[RegExp, string]> = [
  [/\bwon't\b/g, "will not"],
  [/\bshan't\b/g, "shall not"],
  [/\bcan't\b/g, "cannot"],
  [/\bain't\b/g, "is not"],
  [/\bi'm\b/g, "i am"],
  [/n't\b/g, " not"],
  [/'re\b/g, " are"],
  [/'ve\b/g, " have"],
  [/'ll\b/g, " will"],
  // 's (is/has/possessive) and 'd (had/would) are ambiguous: left for the AI checker.
];

/**
 * Canonical form for cheap exact matching: case, quotes, spacing, punctuation
 * and unambiguous contractions do not affect grammar correctness.
 */
export function normalizeAnswer(raw: string): string {
  let s = raw.normalize("NFKC").toLowerCase();
  s = s.replace(/[\u2018\u2019\u02bc`\u00b4]/g, "'").replace(/[\u201c\u201d\u00ab\u00bb]/g, '"');
  for (const [pattern, replacement] of CONTRACTIONS) s = s.replace(pattern, replacement);
  s = s.replace(/\bcan not\b/g, "cannot");
  s = s.replace(/[.,!?;:"]/g, " ");
  return s.replace(/\s+/g, " ").trim();
}

export function matchesAccepted(answer: string, accepted: readonly string[]): boolean {
  const normalized = normalizeAnswer(answer);
  if (!normalized) return false;
  return accepted.some((a) => normalizeAnswer(a) === normalized);
}

export const MAX_ANSWER_LENGTH = 500;
