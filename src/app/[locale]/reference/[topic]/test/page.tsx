import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronLeft } from "lucide-react";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { getSessionUser } from "@/lib/auth/server";
import { getCatalogEntry, isGrammarPageId } from "@/modules/grammar/catalog";
import { LevelBadge } from "@/modules/grammar/ui/LevelBadge";
import { localTitle } from "@/modules/grammar/ui/PageNav";
import { TopicTest } from "@/modules/topic-test/ui/TopicTest";

type Props = PageProps<"/[locale]/reference/[topic]/test">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, topic } = await params;
  if (!isGrammarPageId(topic)) return {};
  const t = await getTranslations({ locale, namespace: "reference.test" });
  return { title: `${t("title")}: ${getCatalogEntry(topic).name}`, robots: { index: false } };
}

export default async function TopicTestPage({ params }: Props) {
  const { locale, topic } = await params;
  if (!isGrammarPageId(topic)) notFound();
  setRequestLocale(locale);
  const title = await localTitle(locale as Locale, topic);
  if (!title) notFound();
  if (!(await getSessionUser())) return redirect({ href: "/sign-in", locale });
  const t = await getTranslations("reference.test");
  const entry = getCatalogEntry(topic);
  return (
    <div className="mx-auto max-w-2xl">
      <Link href={`/reference/${topic}`} className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> {t("backToTopic")}
      </Link>
      <div className="mt-4 flex items-center gap-2">
        <LevelBadge level={entry.level} />
        <span className="text-sm font-medium text-muted-foreground">{t("title")}</span>
      </div>
      <h1 className="mb-6 mt-2 text-3xl font-extrabold">{entry.kind === "tense" ? entry.name : title}</h1>
      <TopicTest topic={topic} />
    </div>
  );
}
