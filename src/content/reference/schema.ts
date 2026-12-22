import { z } from "zod";
import { TENSE_IDS } from "@/modules/tenses/tenses";

const Example = z.object({
  en: z.string().describe("English example sentence"),
  translation: z.string().describe("Translation into the page language"),
});

export const TenseReferenceSchema = z.object({
  localName: z.string().describe("Traditional name of the tense in the page language"),
  summary: z.string().describe("2-4 sentences: what the tense expresses, in plain words"),
  formulas: z
    .array(
      z.object({
        kind: z.enum(["affirmative", "negative", "question"]),
        formula: z.string().describe("Pattern like 'S + have/has + V3'"),
        example: Example,
      }),
    )
    .describe("Exactly three items: affirmative, negative, question"),
  markers: z.array(Example).describe("6-10 typical time markers (word or phrase) with translation"),
  usage: z
    .array(
      z.object({
        title: z.string(),
        description: z.string(),
        examples: z.array(Example),
      }),
    )
    .describe("3-5 cases of use, each with 2 examples"),
  mistakes: z
    .array(
      z.object({
        wrong: z.string().describe("Typical wrong English sentence"),
        right: z.string().describe("Corrected English sentence"),
        explanation: z.string(),
      }),
    )
    .describe("3-5 typical mistakes of Russian/Ukrainian speakers"),
  comparison: z
    .array(z.object({ tenseId: z.enum(TENSE_IDS), explanation: z.string() }))
    .describe("1-3 tenses that are easy to confuse with this one, and how to tell them apart"),
});

export type TenseReference = z.infer<typeof TenseReferenceSchema>;
