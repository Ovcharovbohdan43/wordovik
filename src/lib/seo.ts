import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "@/i18n/locales";
import { env } from "@/lib/env";

/** Public origin of the site. */
export const siteUrl = () => env().BETTER_AUTH_URL.replace(/\/$/, "");

/** hreflang map of a page that exists in every language. `path` starts with "/" or is empty for the home page. */
export function languageUrls(path: string): Record<string, string> {
  const urls = Object.fromEntries(LOCALES.map((l) => [l, `${siteUrl()}/${l}${path}`]));
  return { ...urls, "x-default": urls[DEFAULT_LOCALE]! };
}

/** Canonical address, language versions and link preview of a public page. */
export function publicPage(locale: string, path: string, page: { title: string; description: string }): Metadata {
  const url = `${siteUrl()}/${locale}${path}`;
  return {
    ...page,
    alternates: { canonical: url, languages: languageUrls(path) },
    openGraph: {
      ...page,
      url,
      type: "website",
      siteName: "Wordovik",
      locale: (locale as Locale) === "uk" ? "uk_UA" : "ru",
      images: [{ url: `${siteUrl()}/og/${locale}.png`, width: 1200, height: 630 }],
    },
    twitter: { card: "summary_large_image" },
  };
}
