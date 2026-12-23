import { isTenseId, type TenseId } from "@/modules/tenses/tenses";
import type { AnswerRow } from "./review";
import type { ErrorType } from "./schema";
import { TRAINABLE_ERRORS, type SkillType } from "./traits";

export interface AnswerError {
  type: string;
  /** What the learner wrote. */
  wrong: string;
  /** What it should have been. */
  right: string;
}

export interface AnswerEvent extends AnswerRow {
  errors: readonly AnswerError[];
  /** Tense the learner actually wrote in. */
  usedTense: string | null;
  /** Mixed mode: the tense named before translating. */
  guessedTense?: string | null;
  /** The tense was shown before the answer. */
  hinted?: boolean;
  /** The learner asked for the answer instead of writing one. */
  gaveUp?: boolean;
}

/** What one answer says about each skill separately. */
export interface Evidence {
  /** Was the tense chosen and built right? null: the answer does not tell. */
  tense: boolean | null;
  /** How much the tense part proves: less when the tense was given away. */
  tenseWeight: number;
  confusedWith: TenseId | null;
  /** Skills that failed, with the exact words that were needed ("the", "on"). */
  failed: ReadonlyMap<SkillType, readonly string[]>;
  /** Vocabulary and spelling were fine. */
  words: boolean;
  /** Nothing was written: vocabulary and details were neither right nor wrong. */
  blank: boolean;
}

const HELPERS = new Set(["am", "is", "are", "was", "were", "be", "been", "being", "do", "does", "did", "have", "has", "had", "will", "not"]);
const ARTICLES = new Set(["a", "an", "the"]);
export const PREPOSITIONS: ReadonlySet<string> = new Set("in on at to for from with by about of into since until during under over through".split(" "));

export const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/n't\b/g, " not")
    .replace(/'m\b/g, " am")
    .replace(/'re\b/g, " are")
    .replace(/'ve\b/g, " have")
    .replace(/'ll\b/g, " will")
    .match(/[a-z']+/g) ?? [];

const isSkill = (type: string): type is SkillType => (TRAINABLE_ERRORS as readonly string[]).includes(type);
/** Mistakes that mean the tense itself was built wrong. */
const TENSE_ERRORS: ReadonlySet<ErrorType> = new Set<ErrorType>(["wrong_tense", "auxiliary", "verb_form"]);

/**
 * Splits an answer into evidence per skill. A sentence in the right tense with a wrong article proves the
 * tense and disproves the article; without this split every slip would look like not knowing the tense.
 */
export function readEvidence(e: AnswerEvent): Evidence {
  // Giving up most often means not knowing how to build the tense, but it may be a word as well.
  if (e.gaveUp) return { tense: false, tenseWeight: 0.6, confusedWith: null, failed: new Map(), words: false, blank: true };
  const failed = new Map<SkillType, string[]>();
  let tenseError = false;
  let words = true;
  const add = (type: SkillType, needed: string[]) => failed.set(type, [...(failed.get(type) ?? []), ...needed]);

  if (!e.isCorrect) {
    for (const { type, wrong, right } of e.errors) {
      const had = wordsOf(wrong);
      const missing = wordsOf(right).filter((w) => !had.includes(w));
      if (isSkill(type)) {
        add(type, type === "article" ? missing.filter((w) => ARTICLES.has(w)) : type === "preposition" ? missing.filter((w) => PREPOSITIONS.has(w)) : []);
        tenseError ||= TENSE_ERRORS.has(type);
      } else if (type === "wrong_tense") {
        tenseError = true;
      } else if (type === "missing_word" && missing.length > 0 && missing.length <= 3) {
        // "I late" -> "I was late" is reported as a missing word, but it is the verb "to be" that is missing.
        if (missing.some((w) => HELPERS.has(w))) {
          add("auxiliary", []);
          tenseError = true;
        } else if (missing.some((w) => ARTICLES.has(w))) add("article", missing.filter((w) => ARTICLES.has(w)));
        else if (missing.some((w) => PREPOSITIONS.has(w))) add("preposition", missing.filter((w) => PREPOSITIONS.has(w)));
        else words = false;
      } else if (type === "vocabulary" || type === "spelling") {
        words = false;
      }
    }
  }

  const other = (t: string | null | undefined) => (t && isTenseId(t) && t !== e.tenseId ? t : null);
  // A wrong guess counts even if the translation after it was right: the answer was shown by then.
  const confusedWith = other(e.guessedTense) ?? (e.isCorrect ? null : other(e.usedTense));
  const tense = confusedWith || tenseError ? false : e.isCorrect || e.usedTense === e.tenseId ? true : null;
  return { tense, tenseWeight: tense && (e.hinted || e.guessedTense) ? 0.6 : 1, confusedWith, failed, words, blank: false };
}
