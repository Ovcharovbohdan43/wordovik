import type { MetadataRoute } from "next";
import { TEXTS } from "@/content/library/texts";
import { VIDEOS } from "@/content/library/videos";
import { findTopicReference } from "@/content/reference";
import { LOCALES } from "@/i18n/locales";
import { languageUrls, siteUrl } from "@/lib/seo";
import { CATALOG, isTopicId } from "@/modules/grammar/catalog";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Only pages written in every language: announced topics without an article are 404.
  const written = await Promise.all(
    CATALOG.map(async (e) => {
      const id = e.id;
      return !isTopicId(id) || (await Promise.all(LOCALES.map((l) => findTopicReference(l, id)))).every(Boolean) ? [`/reference/${id}`] : [];
    }),
  );
  const library = ["/library", ...TEXTS.map((t) => `/library/texts/${t.id}`), ...VIDEOS.map((v) => `/library/videos/${v.id}`)];
  return ["", "/level", ...library, "/reference", ...written.flat(), "/privacy"].flatMap((path) =>
    LOCALES.map((l) => ({ url: `${siteUrl()}/${l}${path}`, alternates: { languages: languageUrls(path) } })),
  );
}
