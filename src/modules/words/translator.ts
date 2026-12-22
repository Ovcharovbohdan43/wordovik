import type Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { toTokenUsage, ZERO_USAGE, type TokenUsage } from "@/lib/ai/pricing";
import { AppError } from "@/lib/errors";
import { PROMPT_LANGUAGE_NAME, type Locale } from "@/i18n/locales";

export interface TranslateItem {
  id: string;
  lemma: string;
  pos: string;
  example: string;
  definition: string | null;
}

export interface WordTranslation {
  translations: string[];
  exampleTranslation: string;
}

export interface TranslateOutcome {
  results: Map<string, WordTranslation>;
  usage: TokenUsage;
  model: string;
}

/** Port: Claude in production, a deterministic fake in tests and e2e. */
export interface WordTranslator {
  translate(locale: Locale, items: readonly TranslateItem[]): Promise<TranslateOutcome>;
}

export const TRANSLATE_BATCH_SIZE = 25;
export const MAX_TRANSLATIONS = 3;

const LANGUAGE_RULES: Record<Locale, string> = {
  ru: `Target language: Russian. Every translation and example translation is written in Russian (Cyrillic) only.`,
  uk: `Target language: Ukrainian. Every translation and example translation is written in Ukrainian only: never Russian, never any other language.
Ukrainian and Russian words often look alike: always use the Ukrainian one. For example: hello = "привіт", not "привет"; too = "теж", "також", not "тоже";
cat = "кіт", "кішка"; dinner = "вечеря"; buy = "купувати, купити". Natural literary Ukrainian: no Russianisms, no surzhyk.`,
};

/** One cached system prompt per target language (the language rule must be unmissable). */
export function translatorSystemPrompt(locale: Locale): string {
  return `${TRANSLATOR_SYSTEM_PROMPT}\n\n${LANGUAGE_RULES[locale]}`;
}

export const TRANSLATOR_SYSTEM_PROMPT = `You translate English vocabulary for a flashcard app used by native speakers of Russian and Ukrainian.

For every item you get an English word, its part of speech, an example sentence and sometimes an English definition.
The part of speech and the example sentence define the sense: translate that sense only.

Rules for "translations":
- 1 to ${MAX_TRANSLATIONS} of the most common equivalents, the most common first. Prefer one when one is clearly enough.
- Dictionary form: nouns in nominative singular, verbs in the infinitive (imperfective first when both aspects are common, e.g. "покупать, купить"), adjectives in masculine nominative singular.
- Lowercase unless it is a proper noun. No explanations, notes, brackets, articles or transliteration.
- Each entry is a separate string: never put several variants into one string.
- If the formal dictionary form sounds unnatural for how the word is really used (as in the example), give the natural equivalent instead.
  For example "sorry" in "I'm sorry I'm late" is "извините, простите" in Russian and "вибачте, перепрошую" in Ukrainian, not an adjective.

Rules for "example_translation":
- A natural, idiomatic translation of the whole example sentence, as a native speaker would say it.

Language:
- Write in the target language you are given. Ukrainian must be natural literary Ukrainian: no Russianisms and no surzhyk.
- Never use the em dash or en dash characters.

Return exactly one result per input item, with the same "id".`;

const OutputSchema = z.object({
  items: z.array(z.object({ id: z.string(), translations: z.array(z.string()), example_translation: z.string() })),
});

export function buildTranslatorUserMessage(locale: Locale, items: readonly TranslateItem[]): string {
  const lines = items.map((i, n) =>
    JSON.stringify({ id: String(n + 1), word: i.lemma, part_of_speech: i.pos, example: i.example, definition: i.definition ?? undefined }),
  );
  return `Target language: ${PROMPT_LANGUAGE_NAME[locale]}.\n\nItems (one JSON object per line):\n${lines.join("\n")}`;
}

/** Letters that exist in one of the two languages but not in the other: a cheap guard against the wrong language. */
const FOREIGN_LETTERS: Record<Locale, RegExp> = { ru: /[іїєґ]/i, uk: /[ыэъё]/i };

/** True when the text is written in the target language's alphabet (no Latin, no letters of the other language). */
export function isInLanguage(text: string, locale: Locale): boolean {
  return !/[a-z]/i.test(text) && /[\u0400-\u04ff]/.test(text) && !FOREIGN_LETTERS[locale].test(text);
}

/**
 * True when an example translation is in the target language. Latin words are allowed only when they are
 * quoted from the English sentence ("go", "-ness", CD): grammar terms and abbreviations stay in English.
 */
export function isExampleInLanguage(text: string, locale: Locale, english: string): boolean {
  const source = new Set(english.toLowerCase().match(/[a-z]+/g) ?? []);
  const rest = text.replace(/[a-z]+/gi, (m) => (source.has(m.toLowerCase()) ? "" : m));
  return isInLanguage(rest, locale);
}

/** Keeps the result usable: trims, drops empty, duplicate and wrong-alphabet entries, caps the count. */
export function cleanTranslations(values: readonly string[], locale: Locale): string[] {
  const out: string[] = [];
  for (const v of values.map((s) => s.trim().replace(/[\u2013\u2014]/g, "-"))) {
    if (v && !out.includes(v) && isInLanguage(v, locale)) out.push(v);
  }
  return out.slice(0, MAX_TRANSLATIONS);
}

export class ClaudeWordTranslator implements WordTranslator {
  constructor(
    private readonly client: Anthropic,
    private readonly model: string,
  ) {}

  async translate(locale: Locale, items: readonly TranslateItem[]): Promise<TranslateOutcome> {
    let response;
    try {
      response = await this.client.messages.parse({
        model: this.model,
        max_tokens: 8000,
        output_config: { effort: "low", format: zodOutputFormat(OutputSchema) },
        system: [{ type: "text", text: translatorSystemPrompt(locale), cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: buildTranslatorUserMessage(locale, items) }],
      });
    } catch (err) {
      throw new AppError("ai_unavailable", err instanceof Error ? err.message : "AI request failed");
    }
    if (response.stop_reason === "refusal" || response.stop_reason === "max_tokens" || !response.parsed_output) {
      throw new AppError("ai_unavailable", `Translator returned no result (stop_reason=${response.stop_reason})`);
    }
    const results = new Map<string, WordTranslation>();
    for (const r of response.parsed_output.items) {
      const item = items[Number(r.id) - 1];
      const translations = cleanTranslations(r.translations, locale);
      // A word with nothing usable is left untranslated: it is retried on the next request.
      const exampleTranslation = r.example_translation.trim().replace(/[\u2013\u2014]/g, ",");
      if (item && translations.length && isExampleInLanguage(exampleTranslation, locale, item.example)) {
        results.set(item.id, { translations, exampleTranslation });
      }
    }
    return { results, usage: toTokenUsage(response.usage), model: this.model };
  }
}

/** Free, deterministic translator for tests and local UI work. Never used in production. */
export class FakeWordTranslator implements WordTranslator {
  public calls: Array<{ locale: Locale; ids: string[] }> = [];

  async translate(locale: Locale, items: readonly TranslateItem[]): Promise<TranslateOutcome> {
    this.calls.push({ locale, ids: items.map((i) => i.id) });
    const results = new Map(
      items.map((i) => [i.id, { translations: [`${locale}:${i.lemma}`], exampleTranslation: `${locale}: ${i.example}` }]),
    );
    return { results, usage: { ...ZERO_USAGE, inputTokens: 50 * items.length, outputTokens: 20 * items.length }, model: "fake" };
  }
}
