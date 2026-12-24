import { createHash } from "node:crypto";
import { utcDay } from "@/lib/ai/budget";
import { AppError } from "@/lib/errors";
import type { KeyValueStore, RateLimiter } from "@/lib/kv/types";
import type { Locale } from "@/i18n/locales";
import type { SourceLang, TargetLang, TextTranslator } from "./deepl";
import { MAX_TRANSLATE_CHARS, type TranslateResult } from "./types";

export interface TranslatorDeps {
  /** Null when no DeepL key is configured. */
  translator: TextTranslator | null;
  store: KeyValueStore;
  limiter: RateLimiter;
  limits: { dailyCharsPerUser: number };
  now?: () => Date;
}

const CACHE_TTL_SECONDS = 30 * 24 * 3600;
const DAY_TTL_SECONDS = 2 * 24 * 3600;
const TARGET: Record<Locale, TargetLang> = { ru: "RU", uk: "UK" };

/** Same rule as words added by hand: letters, apostrophes, spaces and hyphens. */
const DICTIONARY_CANDIDATE = /^[A-Za-z][A-Za-z' -]{0,58}$/;

/**
 * Direction is picked from the text: Cyrillic goes to English, anything else is read as English
 * and goes to the interface language. Telling DeepL the source is English keeps single words from
 * being mistaken for German or French.
 */
export function pickDirection(text: string, locale: Locale): { target: TargetLang; source: SourceLang } {
  return /\p{Script=Cyrillic}/u.test(text) ? { target: "EN-US", source: null } : { target: TARGET[locale], source: "EN" };
}

export async function translateText(
  deps: TranslatorDeps,
  input: { userId: string; text: string; locale: Locale; /** The sentence around the text, to pick the right meaning. */ context?: string },
): Promise<TranslateResult> {
  const text = input.text.trim();
  if (!text || text.length > MAX_TRANSLATE_CHARS) throw new AppError("invalid_input", "Text length out of range");
  if (!deps.translator) throw new AppError("translator_unavailable", "DEEPL_API_KEY is not set");

  const { target, source } = pickDirection(text, input.locale);
  const to = target === "EN-US" ? "en" : input.locale;
  const canAddToDictionary = source === "EN" && DICTIONARY_CANDIDATE.test(text) && text.split(/\s+/).length <= 3;
  const cacheKey = `tr:${target}:${createHash("sha256").update(input.context ? `${text}\n${input.context}` : text).digest("base64url")}`;

  const cached = await deps.store.get<{ text: string; from: string }>(cacheKey);
  if (cached) return { ...cached, to, canAddToDictionary };

  if (!(await deps.limiter.limit(input.userId)).success) throw new AppError("rate_limited", "Too many translations");
  // Only characters actually sent to DeepL count: they are what the DeepL plan is billed by.
  const now = deps.now?.() ?? new Date();
  const used = await deps.store.incrBy(`quota:translate:${input.userId}:${utcDay(now)}`, text.length, DAY_TTL_SECONDS);
  if (used > deps.limits.dailyCharsPerUser) throw new AppError("quota_exceeded", "Daily translation limit reached");

  const out = await deps.translator.translate(text, target, source, input.context);
  const value = { text: out.text, from: out.detected };
  await deps.store.set(cacheKey, value, CACHE_TTL_SECONDS);
  return { ...value, to, canAddToDictionary };
}
