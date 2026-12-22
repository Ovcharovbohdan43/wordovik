import { env } from "@/lib/env";
import { getKv } from "@/lib/kv";
import { WindowRateLimiter } from "@/lib/kv/memory";
import { DeepLTranslator, FakeTextTranslator, type TextTranslator } from "./deepl";
import type { TranslatorDeps } from "./service";

let translator: TextTranslator | null | undefined;

/** Production wiring of the translator. Tests build TranslatorDeps directly. */
export async function getTranslatorDeps(): Promise<TranslatorDeps> {
  const e = env();
  translator ??=
    e.TRANSLATOR_PROVIDER === "fake" ? new FakeTextTranslator() : e.DEEPL_API_KEY ? new DeepLTranslator(e.DEEPL_API_KEY) : null;
  const { store } = await getKv();
  return {
    translator,
    store,
    limiter: new WindowRateLimiter(store, e.RATE_LIMIT_TRANSLATIONS_PER_MINUTE, 60, "rl:translate"),
    limits: { dailyCharsPerUser: e.DAILY_TRANSLATE_CHARS_PER_USER },
  };
}
