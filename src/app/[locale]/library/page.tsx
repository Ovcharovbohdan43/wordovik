import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { TEXTS } from "@/content/library/texts";
import { VIDEOS } from "@/content/library/videos";
import type { Locale } from "@/i18n/locales";
import { publicPage } from "@/lib/seo";
import { countWords, readingMinutes } from "@/modules/library/text";
import { LibraryHome } from "@/modules/library/ui/LibraryHome";

export async function generateMetadata({ params }: PageProps<"/[locale]/library">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "library" });
  return publicPage(locale, "/library", { title: t("title"), description: t("intro") });
}

export default async function LibraryPage({ params }: PageProps<"/[locale]/library">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const t = await getTranslations("library");
  const texts = TEXTS.map(({ id, level, title, about, paragraphs }) => {
    const words = countWords(paragraphs.join(" "));
    return { id, level, title, about: about[locale], words, minutes: readingMinutes(words) };
  });
  const videos = VIDEOS.map(({ id, level, title, about, poster, duration }) => ({
    id, level, title, about: about[locale], poster, minutes: Math.max(1, Math.round(duration / 60)),
  }));
  return (
    <>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{t("intro")}</p>
      <LibraryHome texts={texts} videos={videos} />
    </>
  );
}
