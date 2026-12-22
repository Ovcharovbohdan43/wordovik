import { request } from "@/lib/api-client";
import type { Locale } from "@/i18n/locales";
import type { TranslateResult } from "../types";

export function translate(text: string, locale: Locale) {
  return request<TranslateResult>("/api/translate", { method: "POST", body: JSON.stringify({ text, locale }) });
}

const OPEN_EVENT = "wordovik:translator-open";

/** Opens the translator from anywhere (header button, other modules), optionally with text to translate. */
export function openTranslator(text?: string) {
  window.dispatchEvent(new CustomEvent<{ text?: string }>(OPEN_EVENT, { detail: { text } }));
}

export function onOpenTranslator(handler: (text?: string) => void): () => void {
  const listener = (e: Event) => handler((e as CustomEvent<{ text?: string }>).detail?.text);
  window.addEventListener(OPEN_EVENT, listener);
  return () => window.removeEventListener(OPEN_EVENT, listener);
}
