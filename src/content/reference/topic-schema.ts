import { z } from "zod";
import { TOPIC_IDS } from "@/modules/grammar/catalog";
import { TENSE_IDS } from "@/modules/tenses/tenses";

const Example = z.object({
  en: z.string().describe("Correct, natural English sentence"),
  translation: z.string().describe("Translation into the page language"),
});

const TextBlock = z.object({
  type: z.literal("text"),
  tone: z.enum(["plain", "tip", "warning", "note"]).describe("plain: explanation; tip: memory trick; warning: typical trap; note: extra detail"),
  text: z.string().describe("1-4 sentences. **double asterisks** mark key words; English words inside stay in English"),
});

const FormulasBlock = z.object({
  type: z.literal("formulas"),
  items: z
    .array(
      z.object({
        label: z.string().describe("What the pattern is for, e.g. 'Negative' or 'Wish about the past'"),
        formula: z.string().describe("Pattern like 'S + have/has + V3' or 'If + Past Simple, would + V'"),
        exampleEn: z.string(),
        exampleTranslation: z.string(),
      }),
    )
    .describe("1-5 patterns"),
});

const TableBlock = z.object({
  type: z.literal("table"),
  caption: z.string(),
  headers: z.array(z.string()).describe("2-5 column headers"),
  rows: z.array(z.array(z.string())).describe("Each row has exactly as many cells as headers"),
});

const ExamplesBlock = z.object({
  type: z.literal("examples"),
  items: z.array(Example).describe("2-6 examples"),
});

const TimelineBlock = z.object({
  type: z.literal("timeline"),
  caption: z.string().describe("What the scheme shows"),
  events: z
    .array(
      z.object({
        label: z.string().describe("Short label (2-6 words), in the page language or English"),
        start: z.number().describe("Position on a scale from -10 (far past) through 0 (now) to 10 (far future)"),
        end: z.number().describe("Equal to start for a single moment, larger for an action that lasts"),
      }),
    )
    .describe("1-4 events placed on the time axis; the caption names the example situation"),
});

const StepsBlock = z.object({
  type: z.literal("steps"),
  title: z.string().describe("The question the chart answers, e.g. 'Which future form?'"),
  steps: z
    .array(
      z.object({
        condition: z.string().describe("If this is the situation..."),
        result: z.string().describe("...use this form (English)"),
        exampleEn: z.string().describe("Short English example"),
      }),
    )
    .describe("2-6 branches of a decision chart, checked top to bottom"),
});

const TransformBlock = z.object({
  type: z.literal("transform"),
  title: z.string().describe("What changes into what, e.g. 'Active to passive'"),
  items: z
    .array(z.object({ from: z.string().describe("English"), to: z.string().describe("English"), note: z.string().describe("What changed") }))
    .describe("2-6 pairs"),
});

export const BlockSchema = z.discriminatedUnion("type", [
  TextBlock,
  FormulasBlock,
  TableBlock,
  ExamplesBlock,
  TimelineBlock,
  StepsBlock,
  TransformBlock,
]);
export type Block = z.infer<typeof BlockSchema>;

export const TopicReferenceSchema = z.object({
  localName: z.string().describe("Title of the topic in the page language"),
  summary: z.string().describe("2-3 sentences: what this grammar is for, in plain words"),
  sections: z
    .array(
      z.object({
        heading: z.string(),
        blocks: z.array(BlockSchema).describe("2-6 blocks"),
      }),
    )
    .describe("3-7 sections from basic to subtle"),
  mistakes: z
    .array(
      z.object({
        wrong: z.string().describe("Typical wrong English sentence"),
        right: z.string().describe("Corrected English sentence"),
        explanation: z.string(),
      }),
    )
    .describe("3-6 typical mistakes of Russian/Ukrainian speakers"),
  related: z.array(z.enum([...TOPIC_IDS, ...TENSE_IDS])).describe("2-4 related reference pages"),
});

export type TopicReference = z.infer<typeof TopicReferenceSchema>;
