import { z } from "zod";
import { AppError } from "@/lib/errors";

/** DeepL language codes the app uses: English plus the interface languages. */
export type TargetLang = "EN-US" | "RU" | "UK";
export type SourceLang = "EN" | null;

export interface TextTranslation {
  text: string;
  /** Lowercase language code DeepL detected (or was told), e.g. "en", "uk". */
  detected: string;
}

/** Port: DeepL in production, a deterministic fake offline. */
export interface TextTranslator {
  /** `context` is the text around: it picks the right meaning but is not translated (and DeepL does not bill it). */
  translate(text: string, target: TargetLang, source: SourceLang, context?: string): Promise<TextTranslation>;
}

const ResponseSchema = z.object({
  translations: z.array(z.object({ text: z.string(), detected_source_language: z.string() })).min(1),
});

/** Free-plan keys end in ":fx" and are served from a separate host. */
export const deeplBaseUrl = (apiKey: string) =>
  apiKey.endsWith(":fx") ? "https://api-free.deepl.com" : "https://api.deepl.com";

/** https://developers.deepl.com/docs/api-reference/translate */
export class DeepLTranslator implements TextTranslator {
  constructor(
    private readonly apiKey: string,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  async translate(text: string, target: TargetLang, source: SourceLang, context?: string): Promise<TextTranslation> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${deeplBaseUrl(this.apiKey)}/v2/translate`, {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `DeepL-Auth-Key ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ text: [text], target_lang: target, ...(source ? { source_lang: source } : {}), ...(context ? { context } : {}) }),
      });
    } catch (err) {
      throw new AppError("translator_unavailable", `DeepL request failed: ${String(err)}`);
    }
    // 429: too many requests, 456: the account's monthly character quota is used up.
    if (res.status === 429) throw new AppError("rate_limited", "DeepL rate limit");
    if (res.status === 456) throw new AppError("budget_exceeded", "DeepL quota exhausted");
    if (!res.ok) throw new AppError("translator_unavailable", `DeepL responded ${res.status}`);
    const parsed = ResponseSchema.safeParse(await res.json().catch(() => null));
    if (!parsed.success) throw new AppError("translator_unavailable", "Unexpected DeepL response");
    const [first] = parsed.data.translations;
    return { text: first!.text, detected: first!.detected_source_language.toLowerCase() };
  }
}

/** Offline stand-in for tests and e2e: marks the text with the target language. */
export class FakeTextTranslator implements TextTranslator {
  public calls: Array<{ text: string; target: TargetLang; source: SourceLang; context?: string }> = [];

  async translate(text: string, target: TargetLang, source: SourceLang, context?: string): Promise<TextTranslation> {
    this.calls.push({ text, target, source, ...(context ? { context } : {}) });
    return { text: `[${target}] ${text}`, detected: source?.toLowerCase() ?? (target === "EN-US" ? "uk" : "en") };
  }
}
