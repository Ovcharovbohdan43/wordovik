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
  // 's (is/has/possessive) and 'd (had/would) are ambiguous: matchesAccepted tries every reading.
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

/** Third forms that do not end in -ed: after 's and 'd they show that has or had was meant. */
const IRREGULAR_V3 = new Set(
  "been become begun bitten blown bought broken brought built burnt caught chosen come cost cut done drawn driven drunk eaten fallen felt flown forgotten fought found frozen given gone got gotten grown had heard hidden hit held hurt kept known laid learnt led left lent let lost made meant met paid put read ridden risen run said seen sent set shown shut slept sold spent spoken spread stolen stood struck stuck sung swum taken taught thought thrown told understood woken won worn written".split(" "),
);
const SMALL = new Set("already just never always ever not only recently finally still he she it we they you i".split(" "));

/** "She's a car" is not "she has a car": 's and 'd replace have only where it is a helper. */
function helperHave(rest: readonly string[]): boolean {
  const next = rest.find((w) => !SMALL.has(w) && !/ly$/.test(w));
  return !!next && (IRREGULAR_V3.has(next) || /..ed$/.test(next));
}

/** Everything a normalized answer with 's or 'd may stand for. */
function readings(normalized: string): string[] {
  const words = normalized.split(" ");
  let out = [""];
  let open = 3;
  words.forEach((word, i) => {
    const m = /^([a-z]+)'(s|d)$/.exec(word);
    const options = [word];
    if (m && i < words.length - 1 && open-- > 0) {
      options.push(`${m[1]} ${m[2] === "s" ? "is" : "would"}`);
      if (helperHave(words.slice(i + 1))) options.push(`${m[1]} ${m[2] === "s" ? "has" : "had"}`);
    }
    out = out.flatMap((start) => options.map((o) => (start ? `${start} ${o}` : o)));
  });
  return out;
}

/**
 * Whether the answer is one of the known ones. Short forms are read only in the answer: a known "he's been"
 * must not let "he is been" through.
 */
export function matchesAccepted(answer: string, accepted: readonly string[]): boolean {
  const normalized = normalizeAnswer(answer);
  if (!normalized) return false;
  const known = new Set(accepted.map(normalizeAnswer));
  return readings(normalized).some((r) => known.has(r));
}

export const MAX_ANSWER_LENGTH = 500;
