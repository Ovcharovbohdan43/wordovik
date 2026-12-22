import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { toTokenUsage, ZERO_USAGE, type TokenUsage } from "@/lib/ai/pricing";
import { AppError } from "@/lib/errors";
import { PARTS_OF_SPEECH, WORD_LEVELS, type PartOfSpeech, type WordLevel } from "./levels";

export interface WordDescription {
  lemma: string;
  pos: PartOfSpeech;
  level: WordLevel;
  example: string;
}

export interface DescribeOutcome {
  /** null: not a real English word or expression. */
  description: WordDescription | null;
  usage: TokenUsage;
  model: string;
}

/** Port: describes a word a learner adds by hand (Claude in production, a fake in tests). */
export interface WordDescriber {
  describe(input: string, dictionaryDefinition: string | null): Promise<DescribeOutcome>;
}

export const DESCRIBER_SYSTEM_PROMPT = `You help learners of English (native speakers of Russian and Ukrainian) add words to their personal vocabulary.

You get what the learner typed, and sometimes a dictionary definition. Decide:
- "is_english": true only if it is a real English word or a common fixed expression (a typo of a real word counts: correct it).
  False for gibberish, names of people or brands, or words of other languages.
- "lemma": the dictionary (base) form, lowercase unless it is a proper noun: "went" -> "go", "children" -> "child", "better" stays "better" only if meant as such.
- "part_of_speech": the most common part of speech of the lemma.
- "level": the CEFR level (A1..C1; use C1 for C2 words) at which learners usually meet it.
- "example": one short, natural, modern sentence using the lemma in that sense (at most 14 words), ending with punctuation.

Never use the em dash or en dash characters. If "is_english" is false, still fill the other fields with your best guess.`;

const OutputSchema = z.object({
  is_english: z.boolean(),
  lemma: z.string(),
  part_of_speech: z.enum(PARTS_OF_SPEECH),
  level: z.enum(WORD_LEVELS),
  example: z.string(),
});

export class ClaudeWordDescriber implements WordDescriber {
  constructor(
    private readonly client: Anthropic,
    private readonly model: string,
  ) {}

  async describe(input: string, dictionaryDefinition: string | null): Promise<DescribeOutcome> {
    let response;
    try {
      response = await this.client.messages.parse({
        model: this.model,
        max_tokens: 2000,
        output_config: { effort: "low", format: zodOutputFormat(OutputSchema) },
        system: [{ type: "text", text: DESCRIBER_SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
        messages: [
          {
            role: "user",
            content: JSON.stringify({ typed: input, dictionary_definition: dictionaryDefinition ?? undefined }),
          },
        ],
      });
    } catch (err) {
      throw new AppError("ai_unavailable", err instanceof Error ? err.message : "AI request failed");
    }
    const out = response.parsed_output;
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens" || !out) {
      throw new AppError("ai_unavailable", `Describer returned no result (stop_reason=${response.stop_reason})`);
    }
    const lemma = out.lemma.trim();
    const example = out.example.trim().replace(/[\u2013\u2014]/g, ",");
    const description =
      out.is_english && /^[A-Za-z][A-Za-z' -]{0,58}$/.test(lemma) && example.length >= 3
        ? { lemma, pos: out.part_of_speech, level: out.level, example }
        : null;
    return { description, usage: toTokenUsage(response.usage), model: this.model };
  }
}

/** Deterministic describer for tests and e2e: words starting with "zz" are "not English". */
export class FakeWordDescriber implements WordDescriber {
  public calls: string[] = [];

  async describe(input: string): Promise<DescribeOutcome> {
    this.calls.push(input);
    const lemma = input.trim().toLowerCase();
    return {
      model: "fake",
      usage: { ...ZERO_USAGE, inputTokens: 60, outputTokens: 30 },
      description: lemma.startsWith("zz") ? null : { lemma, pos: "noun", level: "B1", example: `This is a ${lemma}.` },
    };
  }
}
