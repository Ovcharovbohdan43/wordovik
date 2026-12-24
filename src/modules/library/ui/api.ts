import type { Locale } from "@/i18n/locales";
import { request } from "@/lib/api-client";
import type { MyWord } from "@/modules/words/types";
import type { LookupResult } from "../types";

export function lookup(word: string, sentence: string, locale: Locale) {
  return request<LookupResult>("/api/library/lookup", { method: "POST", body: JSON.stringify({ word, sentence, locale }) });
}

/** Adds exactly this dictionary word: "left" can be a verb or an adjective. */
export function addDictionaryWord(wordId: string, locale: Locale) {
  return request<MyWord>("/api/words/my", { method: "POST", body: JSON.stringify({ wordId, locale }) });
}
