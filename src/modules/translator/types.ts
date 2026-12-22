import type { Locale } from "@/i18n/locales";

export const MAX_TRANSLATE_CHARS = 1000;

export type TranslateLanguage = "en" | Locale;

export interface TranslateResult {
  text: string;
  from: string;
  to: TranslateLanguage;
  /** The source is one English word or short phrase that can go to the learner's dictionary. */
  canAddToDictionary: boolean;
}
