import { z } from "zod";
import { REFERENCE_SECTIONS, TENSE_IDS } from "@/modules/tenses/tenses";

export const ERROR_TYPES = [
  "wrong_tense",
  "auxiliary",
  "verb_form",
  "word_order",
  "agreement",
  "article",
  "preposition",
  "vocabulary",
  "spelling",
  "missing_word",
  "extra_word",
  "other",
] as const;
export type ErrorType = (typeof ERROR_TYPES)[number];

export const AnswerErrorSchema = z.object({
  type: z.enum(ERROR_TYPES),
  fragment: z.string().describe("Exact wrong fragment from the student's answer"),
  explanation: z.string().describe("Why it is wrong, in the feedback language, plain words"),
  correct_form: z.string().describe("Corrected fragment in English"),
  rule_tense: z.enum(TENSE_IDS).nullable().describe("Tense whose reference page explains this rule, or null"),
  rule_section: z.enum(REFERENCE_SECTIONS).nullable().describe("Section of that reference page, or null"),
});

export const CheckResultSchema = z.object({
  is_correct: z.boolean().describe("True if the answer is a grammatically correct, natural translation"),
  used_tense: z.enum(TENSE_IDS).nullable().describe("Tense the student actually used, null if unclear"),
  corrected_answer: z.string().describe("Best correct translation, as close to the student's wording as possible"),
  errors: z.array(AnswerErrorSchema),
  summary: z.string().describe("One or two sentences in the feedback language"),
});

export type AnswerError = z.infer<typeof AnswerErrorSchema>;
export type CheckResult = z.infer<typeof CheckResultSchema>;
