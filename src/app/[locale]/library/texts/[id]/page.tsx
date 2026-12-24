import type { Metadata } from "next";
import { ArrowRight, ChevronLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { findText, TEXTS } from "@/content/library/texts";
import { LOCALES, type Locale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { publicPage } from "@/lib/seo";
import { LevelBadge } from "@/modules/grammar/ui/LevelBadge";
import { phoneticsFor } from "@/modules/library/phonetics";
import { countWords, readingMinutes, splitSentences } from "@/modules/library/text";
import { TextReader } from "@/modules/library/ui/TextReader";

type Props = PageProps<"/[locale]/library/texts/[id]">;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => TEXTS.map((t) => ({ locale, id: t.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const text = findText(id);
  return text ? publicPage(locale, `/library/texts/${id}`, { title: text.title, description: text.about[locale as Locale] }) : {};
}

export default async function TextPage({ params }: Props) {
  const { locale, id } = (await params) as { locale: Locale; id: string };
  const text = findText(id);
  if (!text) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("library");
  const words = countWords(text.paragraphs.join(" "));
  const next = TEXTS[TEXTS.indexOf(text) + 1];
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/library" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> {t("back")}
      </Link>
      <div className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
        <LevelBadge level={text.level} /> {t("words", { count: words })}, {t("minutes", { count: readingMinutes(words) })}
      </div>
      <h1 lang="en" className="mt-2 text-3xl font-extrabold sm:text-4xl">
        {text.title}
      </h1>
      <p className="mt-2 text-muted-foreground">{text.about[locale]}</p>
      <p className="mt-4 mb-6 rounded-2xl bg-secondary px-4 py-3 text-sm">{t("tapHint")}</p>
      <TextReader paragraphs={text.paragraphs.map(splitSentences)} phonetics={phoneticsFor(text.paragraphs)} />
      {next && (
        <Button asChild variant="outline" className="mt-10 h-auto rounded-full py-2 whitespace-normal">
          <Link href={`/library/texts/${next.id}`}>
            <span>
              {t("nextText")}: <span lang="en">{next.title}</span>
            </span>
            <ArrowRight />
          </Link>
        </Button>
      )}
    </article>
  );
}
