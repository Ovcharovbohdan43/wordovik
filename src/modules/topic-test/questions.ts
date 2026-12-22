import type { Locale } from "@/i18n/locales";
import { findTopicReference, loadTenseReference } from "@/content/reference";
import { isTopicId, type GrammarPageId } from "@/modules/grammar/catalog";
import { getTense, type TenseId } from "@/modules/tenses/tenses";
import { tenseOptions } from "@/modules/translation-tenses/tense-quiz";
import { CONTEXT_DEPENDENT } from "./context-dependent";

export const TEST_LENGTH = 10;
export const PASS_SHARE = 0.8;

/**
 * Stored question. `key` names the material it checks, so a retake can bring back what went wrong.
 * - correct: which of four sentences has no mistake
 * - mistake: which of four sentences has a mistake
 * - tense: which of four sentences is in the topic's tense
 * - build: put the sentence together from word tiles, some of them extra
 */
export type StoredQuestion =
  | { kind: "correct" | "mistake"; key: string; options: string[]; answer: string; wrong: string; right: string; explanation: string }
  | { kind: "tense"; key: string; tenseId: TenseId; options: string[]; answer: string }
  | { kind: "build"; key: string; prompt: string; tiles: string[]; accepted: string[] };

export interface BankSource {
  tenseId: string;
  prompt: string;
  accepted: string[];
}

type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const CYRILLIC = /[а-яёіїєґ]/i;

/** Article mistakes as clean sentences: the first of several right variants, no notes in brackets. */
export function usableMistakes<T extends { wrong: string; right: string; explanation: string }>(mistakes: readonly T[]) {
  return mistakes.flatMap(({ wrong, right, explanation }) => {
    // A note after the wrong sentence means it is wrong only in some context: not a fair question.
    if (/[()=/]/.test(wrong) && !/\s\/\s/.test(wrong)) return [];
    const first = (s: string) => s.split(/\s\/\s/)[0]!.replace(/\s*\([^)]*\)/g, "").trim();
    const w = first(wrong);
    const r = first(right);
    return CYRILLIC.test(w + r) || w === r ? [] : [{ wrong: w, right: r, explanation }];
  });
}

/** One plain sentence of a length that is neither trivial nor a puzzle. */
export function isBuildable(en: string): boolean {
  const words = en.trim().split(/\s+/).length;
  return words >= 3 && words <= 12 && /^[A-Z][^/()[\]=+*…"“”]*[.!?]$/.test(en) && !/\.\.|[.!?]\s/.test(en) && !CYRILLIC.test(en);
}

/** Swaps that can never give a second right answer for the same sentence. */
const SWAPS: Record<string, string[]> = {
  is: ["are", "am"],
  are: ["is", "am"],
  am: ["is", "are"],
  has: ["have"],
  have: ["has"],
  do: ["does"],
  does: ["do"],
  "don't": ["doesn't"],
  "doesn't": ["don't"],
  "isn't": ["aren't"],
  "aren't": ["isn't"],
  "hasn't": ["haven't"],
  "haven't": ["hasn't"],
  a: ["an"],
  an: ["a"],
};
const AUXILIARIES = ["have", "has", "had", "was", "were", "is", "are", "did", "does", "will", "been"];
const EXTRA_TILES = 2;

export const bare = (word: string) => word.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[^a-z'-]/g, "");

/** Words of the sentence plus a few that do not belong, shuffled. `extra` are typical wrong words of the topic. */
export function buildTiles(sentence: string, extra: readonly string[], random: Random): string[] {
  const words = sentence.trim().split(/\s+/);
  const present = new Set(words.map(bare));
  const swaps = shuffle([...new Set(words.flatMap((w) => SWAPS[bare(w)] ?? []))], random);
  const candidates = [...swaps, ...shuffle([...new Set(extra)], random)].filter((w, i, all) => !present.has(w) && all.indexOf(w) === i);
  const tiles = [...words, ...candidates.slice(0, EXTRA_TILES).map((w) => w.replace(/^i(?='|$)/, "I"))];
  // A shuffle that leaves the words in order would give the answer away.
  for (let i = 0; i < 5; i++) {
    const mixed = shuffle(tiles, random);
    if (mixed.slice(0, words.length).join(" ") !== words.join(" ")) return mixed;
  }
  return tiles.reverse();
}

/** Words that are often both possible in the same place: as an extra tile they could make a second right sentence. */
const INTERCHANGEABLE = new Set(["a", "an", "the", "that", "which", "who", "whom", "may", "might", "could", "can", "some", "any", "if", "when", "very", "too", "so"]);

/** Words typical mistakes of the topic add. */
function wrongWords(mistakes: ReadonlyArray<{ wrong: string; right: string }>): string[] {
  return mistakes.flatMap(({ wrong, right }) => {
    const ok = new Set(right.split(/\s+/).map(bare));
    return wrong
      .split(/\s+/)
      .map(bare)
      .filter((w) => w.length > 1 && !ok.has(w) && !INTERCHANGEABLE.has(w));
  });
}

/** Sentence pairs of an article, wherever they are nested. */
function examplesIn(node: unknown, out: Array<{ en: string; translation: string }> = []) {
  if (Array.isArray(node)) node.forEach((x) => examplesIn(x, out));
  else if (node && typeof node === "object") {
    const o = node as Record<string, unknown>;
    if (typeof o.en === "string" && typeof o.translation === "string") out.push({ en: o.en, translation: o.translation });
    if (typeof o.exampleEn === "string" && typeof o.exampleTranslation === "string") out.push({ en: o.exampleEn, translation: o.exampleTranslation });
    Object.values(o).forEach((x) => examplesIn(x, out));
  }
  return out;
}

/** Failed last time first, then not seen, then the rest; random inside each group. */
function prioritize<T>(items: readonly T[], keyOf: (x: T) => string, past: ReadonlyMap<string, boolean>, random: Random): T[] {
  const rank = (x: T) => ({ false: 0, undefined: 1, true: 2 })[String(past.get(keyOf(x))) as "true" | "false" | "undefined"];
  return shuffle(items, random).sort((a, b) => rank(a) - rank(b));
}

/** Makes a test from checked material only: the article and, for tenses, the sentence bank. No AI, no cost. */
export async function makeQuestions(params: {
  page: GrammarPageId;
  locale: Locale;
  /** Bank sentences of all tenses (used on tense pages). */
  bank: readonly BankSource[];
  /** Results of earlier runs by question key: false for what went wrong last time. */
  past?: ReadonlyMap<string, boolean>;
  random?: Random;
}): Promise<StoredQuestion[]> {
  const { page, locale, bank } = params;
  const random = params.random ?? Math.random;
  const past = params.past ?? new Map<string, boolean>();
  const article = isTopicId(page) ? await findTopicReference(locale, page) : await loadTenseReference(locale, page);
  if (!article) return [];

  const mistakes = usableMistakes(article.mistakes);
  const surelyWrong = mistakes.filter((m) => !CONTEXT_DEPENDENT.has(m.wrong));
  const choices = prioritize(mistakes, (m) => `m:${m.right}`, past, random).flatMap((m, i): StoredQuestion[] => {
    // Every right sentence is safe to show as right; only undoubtedly wrong ones may stand as wrong.
    const fewWrong = surelyWrong.filter((x) => x !== m).length < 3;
    const kind = (i % 2 || fewWrong) && surelyWrong.includes(m) ? "mistake" : "correct";
    const others = shuffle((kind === "correct" ? surelyWrong : mistakes).filter((x) => x !== m), random).slice(0, 3);
    if (others.length < 3) return [];
    const [answer, rest] = kind === "correct" ? [m.right, others.map((o) => o.wrong)] : [m.wrong, others.map((o) => o.right)];
    return [{ kind, key: `m:${m.right}`, options: shuffle([answer, ...rest], random), answer, ...m }];
  });

  const isTense = !isTopicId(page);
  const own = isTense ? bank.filter((b) => b.tenseId === page) : [];
  const extra = isTense ? AUXILIARIES : wrongWords(surelyWrong);
  const material = [
    ...own.map((b) => ({ prompt: b.prompt, accepted: b.accepted, main: b.accepted.find(isBuildable) })),
    ...examplesIn(article).map((e) => ({ prompt: e.translation.replaceAll("**", ""), accepted: [e.en], main: isBuildable(e.en) ? e.en : undefined })),
  ].filter((x, i, all): x is typeof x & { main: string } => Boolean(x.main) && all.findIndex((y) => y.main === x.main) === i);
  const builds = prioritize(material, (x) => `b:${x.main}`, past, random).map((x): StoredQuestion => {
    const inAnswers = new Set(x.accepted.flatMap((a) => a.split(/\s+/).map(bare)));
    return { kind: "build", key: `b:${x.main}`, prompt: x.prompt, accepted: x.accepted, tiles: buildTiles(x.main, extra.filter((w) => !inAnswers.has(w)), random) };
  });

  const forms = isTense ? tenseQuestions(page as TenseId, bank, past, random) : [];

  // Aim for a mix; if one kind runs short, the others fill the gap.
  const plan: Array<[StoredQuestion[], number]> = isTense ? [[forms, 3], [choices, 3], [builds, 4]] : [[choices, 5], [builds, 5]];
  const chosen = plan.flatMap(([list, n]) => list.slice(0, n));
  const spare = plan.flatMap(([list, n]) => list.slice(n)).sort((a, b) => Number(b.kind === "build") - Number(a.kind === "build"));
  return shuffle([...chosen, ...spare.slice(0, Math.max(0, TEST_LENGTH - chosen.length))], random);
}

function tenseQuestions(page: TenseId, bank: readonly BankSource[], past: ReadonlyMap<string, boolean>, random: Random): StoredQuestion[] {
  const sentences = (id: string) => bank.filter((b) => b.tenseId === id).map((b) => b.accepted[0]!);
  return prioritize(sentences(page), (s) => `t:${s}`, past, random).flatMap((answer): StoredQuestion[] => {
    const others = tenseOptions(page, random)
      .filter((t) => t.id !== page)
      .flatMap((t) => shuffle(sentences(t.id), random).slice(0, 1));
    return others.length < 3 ? [] : [{ kind: "tense", key: `t:${answer}`, tenseId: getTense(page).id, options: shuffle([answer, ...others], random), answer }];
  });
}
