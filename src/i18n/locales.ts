export const LOCALES = ["ru", "uk"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "ru";

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/** Language names used inside English-language AI prompts. */
export const PROMPT_LANGUAGE_NAME: Record<Locale, string> = {
  ru: "Russian",
  uk: "Ukrainian",
};
