import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import type { Locale } from "@/i18n/locales";
import { CATALOG, catalogByLevel, GRAMMAR_LEVELS } from "@/modules/grammar/catalog";
import { publicPage } from "@/lib/seo";
import { SaveOffline } from "@/modules/grammar/ui/SaveOffline";
import { LevelBadge } from "@/modules/grammar/ui/LevelBadge";
import { localTitle } from "@/modules/grammar/ui/PageNav";
import { StatusSummary, TopicLink, TopicStatusLabel, TopicStatusProvider } from "@/modules/topic-test/ui/TopicStatus";

export async function generateMetadata({ params }: PageProps<"/[locale]/reference">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reference" });
  return publicPage(locale, "/reference", { title: t("title"), description: t("intro") });
}

export default async function ReferenceIndexPage({ params }: PageProps<"/[locale]/reference">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const t = await getTranslations("reference");
  const levels = await Promise.all(
    GRAMMAR_LEVELS.map(async (level) => ({
      level,
      entries: await Promise.all(catalogByLevel(level).map(async (entry) => ({ entry, title: await localTitle(locale, entry.id) }))),
    })),
  );

  const paths = [`/${locale}/reference`, ...levels.flatMap((l) => l.entries.filter((e) => e.title).map((e) => `/${locale}/reference/${e.entry.id}`))];

  return (
    <TopicStatusProvider>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">{t("intro")}</p>
      <StatusSummary total={CATALOG.length} />
      <SaveOffline paths={paths} />

      <nav aria-label={t("levelsNav")} className="sticky top-16 z-10 -mx-4 mt-6 flex gap-2 overflow-x-auto bg-background/85 px-4 py-3 backdrop-blur sm:mx-0 sm:px-0">
        {levels.map(({ level, entries }) => (
          <a key={level} href={`#${level}`} className="flex shrink-0 items-center gap-2 rounded-full border bg-card px-3.5 py-1.5 text-sm font-semibold hover:bg-muted">
            {level} <span className="text-xs font-normal text-muted-foreground">{entries.length}</span>
          </a>
        ))}
      </nav>

      <div className="mt-4 flex flex-col gap-12">
        {levels.map(({ level, entries }) => (
          <section key={level} id={level} className="scroll-mt-32" aria-labelledby={`${level}-title`}>
            <div className="flex items-center gap-3">
              <LevelBadge level={level} className="px-3 py-1 text-sm" />
              <h2 id={`${level}-title`} className="text-2xl font-bold">
                {t(`levels.${level}.title`)}
              </h2>
            </div>
            <p className="mt-2 max-w-3xl text-muted-foreground">{t(`levels.${level}.description`)}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {entries.map(({ entry, title }) =>
                title ? (
                  <TopicLink
                    key={entry.id}
                    topic={entry.id}
                    className="group flex items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 font-bold">
                        {entry.kind === "tense" && <span className="size-2 shrink-0 rounded-full bg-brand-blue" role="img" aria-label={t("tense")} />}
                        <span lang="en">{entry.name}</span>
                      </div>
                      <div className="text-sm text-muted-foreground">{title}</div>
                      <TopicStatusLabel topic={entry.id} />
                    </div>
                    <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </TopicLink>
                ) : (
                  <div key={entry.id} className="flex items-center justify-between gap-3 rounded-2xl border border-dashed p-4 text-muted-foreground" aria-disabled="true">
                    <span lang="en" className="font-bold">
                      {entry.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold">{t("soon")}</span>
                  </div>
                ),
              )}
            </div>
          </section>
        ))}
      </div>
    </TopicStatusProvider>
  );
}
