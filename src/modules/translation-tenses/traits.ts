import type { TenseId } from "@/modules/tenses/tenses";
import type { ErrorType } from "./schema";

export type SentenceForm = "affirmative" | "negative" | "question";

/** Kinds of mistakes that can be practised with chosen sentences. Spelling and vocabulary come back with the sentence itself. */
export const TRAINABLE_ERRORS = ["article", "preposition", "agreement", "auxiliary", "verb_form", "word_order"] as const satisfies readonly ErrorType[];
export type SkillType = (typeof TRAINABLE_ERRORS)[number];

/** What a sentence makes the learner practise, read from its English answer. */
export interface Traits {
  form: SentenceForm;
  /** Mistake types this sentence gives a chance to make (and so to unlearn). */
  trains: ReadonlySet<SkillType>;
  /** Words of the answer: to practise an exact article or preposition and to vary vocabulary. */
  words: ReadonlySet<string>;
  length: number;
}

const ARTICLE = /\b(?:a|an|the)\b/;
const PREPOSITION = /\b(?:in|on|at|to|for|from|with|by|about|of|into|since|until|during|under|over|through)\b/;
const THIRD_PERSON = /\b(?:he|she|it|everyone|everybody|someone|nobody)\b|\b(?:is|has|does|was)(?:n't)?\b/;
const ADVERBS = /\b(?:always|usually|often|sometimes|never|ever|already|just|still|yet|rarely|seldom|also|only)\b/;
/** Tenses with a plain main verb; the others need V2, V3 or -ing, where the wrong form is easy to pick. */
const PLAIN_FORM: ReadonlySet<TenseId> = new Set<TenseId>(["present_simple", "future_simple"]);
/** Tenses without an auxiliary in affirmative sentences. */
const NO_AUXILIARY: ReadonlySet<TenseId> = new Set<TenseId>(["present_simple", "past_simple"]);
const TO_BE = /\b(?:am|is|are|was|were)\b/;

export function traitsOf(tenseId: TenseId, english: string): Traits {
  const s = english.toLowerCase().replace(/[\u2018\u2019]/g, "'");
  const form: SentenceForm = /\?\s*$/.test(s) ? "question" : /n't\b|\b(?:not|never|cannot)\b/.test(s) ? "negative" : "affirmative";
  const trains = new Set<SkillType>();
  if (ARTICLE.test(s)) trains.add("article");
  if (PREPOSITION.test(s)) trains.add("preposition");
  if (THIRD_PERSON.test(s)) trains.add("agreement");
  // "I was late": the learner's language has no verb here, so it gets lost like an auxiliary.
  if (form !== "affirmative" || !NO_AUXILIARY.has(tenseId) || TO_BE.test(s)) trains.add("auxiliary");
  if (!PLAIN_FORM.has(tenseId)) trains.add("verb_form");
  if (form === "question" || ADVERBS.test(s)) trains.add("word_order");
  const words = s.match(/[a-z']+/g) ?? [];
  return { form, trains, words: new Set(words), length: words.length };
}
