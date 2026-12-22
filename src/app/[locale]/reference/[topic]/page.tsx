import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ChevronLeft, CircleCheck, CircleX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { LOCALES, type Locale } from "@/i18n/locales";
import { findTopicReference, loadTenseReference } from "@/content/reference";
import { CATALOG, getCatalogEntry, isGrammarPageId, isTopicId, type GrammarPageId } from "@/modules/grammar/catalog";
import { publicPage } from "@/lib/seo";
import { LevelBadge } from "@/modules/grammar/ui/LevelBadge";
import { ReadTracker } from "@/modules/grammar/ui/ReadTracker";
import { TopicArticle } from "@/modules/grammar/ui/TopicArticle";
import { TestInvite } from "@/modules/topic-test/ui/TopicStatus";
import { Contents, Pager } from "@/modules/grammar/ui/PageNav";
import { getTense, isTenseId, REFERENCE_SECTIONS, type TenseId } from "@/modules/tenses/tenses";

/** Article summaries carry inline markup; search results need plain text. */
const plainText = (s: string) => s.replace(/[*_`]/g, "");

type Props = PageProps<"/[locale]/reference/[topic]">;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => CATALOG.map((e) => ({ locale, topic: e.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, topic } = await params;
  if (isTopicId(topic)) {
    const ref = await findTopicReference(locale as Locale, topic);
    return ref ? publicPage(locale, `/reference/${topic}`, { title: ref.localName, description: plainText(ref.summary) }) : {};
  }
  if (!isTenseId(topic)) return {};
  const ref = await loadTenseReference(locale as Locale, topic);
  return publicPage(locale, `/reference/${topic}`, { title: `${getTense(topic).name}: ${ref.localName}`, description: ref.summary });
}

export default async function ReferencePage({ params }: Props) {
  const { locale, topic } = await params;
  if (!isGrammarPageId(topic)) notFound();
  setRequestLocale(locale);
  if (isTopicId(topic)) {
    const article = await findTopicReference(locale as Locale, topic);
    if (!article) notFound();
    return <TopicArticle locale={locale as Locale} id={topic} article={article} />;
  }
  return <TenseReferencePage locale={locale as Locale} tense={topic as TenseId} />;
}

async function TenseReferencePage({ locale, tense }: { locale: Locale; tense: TenseId }) {
  const t = await getTranslations("reference");
  const ref = await loadTenseReference(locale, tense);
  const meta = getTense(tense);

  const h2 = "mb-3 text-xl font-bold";
  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/reference" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> {t("backToList")}
      </Link>
      <div className="mt-4">
        <LevelBadge level={getCatalogEntry(tense as GrammarPageId).level} />
      </div>
      <h1 className="mt-2 text-4xl font-extrabold">{meta.name}</h1>
      <p className="mt-1 text-lg text-muted-foreground">{ref.localName}</p>
      <Contents items={REFERENCE_SECTIONS.map((id) => ({ id, label: t(`sections.${id}`) }))} />

      <section id="summary" className="mt-8 scroll-mt-24">
        <h2 className={h2}>{t("sections.summary")}</h2>
        <p className="text-lg leading-relaxed">{ref.summary}</p>
      </section>

      <section id="formula" className="mt-10 scroll-mt-24">
        <h2 className={h2}>{t("sections.formula")}</h2>
        <div className="grid gap-3">
          {ref.formulas.map((f) => (
            <div key={f.kind} className="grid gap-2 rounded-2xl border bg-card p-4 sm:grid-cols-[140px_1fr_1fr] sm:items-center">
              <div className="text-sm font-semibold text-muted-foreground">{t(`formulaKinds.${f.kind}`)}</div>
              <code className="w-fit rounded-lg bg-accent px-2.5 py-1 font-mono text-sm font-semibold text-accent-foreground">
                {f.formula}
              </code>
              <div>
                <div lang="en" className="font-medium">{f.example.en}</div>
                <div className="text-sm text-muted-foreground">{f.example.translation}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="markers" className="mt-10 scroll-mt-24">
        <h2 className={h2}>{t("sections.markers")}</h2>
        <ul className="flex flex-wrap gap-2">
          {ref.markers.map((m) => (
            <li key={m.en} className="rounded-full border bg-card px-3 py-1.5 text-sm">
              <span lang="en" className="font-semibold">{m.en}</span>{" "}
              <span className="text-muted-foreground">({m.translation})</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="usage" className="mt-10 scroll-mt-24">
        <h2 className={h2}>{t("sections.usage")}</h2>
        <div className="grid gap-4">
          {ref.usage.map((u) => (
            <div key={u.title} className="rounded-2xl border bg-card p-5">
              <h3 className="font-bold">{u.title}</h3>
              <p className="mt-1 text-muted-foreground">{u.description}</p>
              <ul className="mt-3 grid gap-2">
                {u.examples.map((ex) => (
                  <li key={ex.en} className="border-l-2 border-primary/50 pl-3">
                    <div lang="en" className="font-medium">{ex.en}</div>
                    <div className="text-sm text-muted-foreground">{ex.translation}</div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section id="mistakes" className="mt-10 scroll-mt-24">
        <h2 className={h2}>{t("sections.mistakes")}</h2>
        <div className="grid gap-3">
          {ref.mistakes.map((m) => (
            <div key={m.wrong} className="rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-2 text-destructive">
                <CircleX className="mt-0.5 size-4 shrink-0" aria-label={t("wrong")} />
                <s lang="en">{m.wrong}</s>
              </div>
              <div className="mt-1 flex items-start gap-2 font-semibold text-success">
                <CircleCheck className="mt-0.5 size-4 shrink-0" aria-label={t("right")} />
                <span lang="en">{m.right}</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{m.explanation}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="comparison" className="mt-10 scroll-mt-24">
        <h2 className={h2}>{t("sections.comparison")}</h2>
        <ul className="grid gap-3">
          {ref.comparison.map((c) => (
            <li key={c.tenseId} className="rounded-2xl border bg-card p-4">
              <Link href={`/reference/${c.tenseId}`} className="font-bold text-primary hover:underline">
                {getTense(c.tenseId).name}
              </Link>
              <p className="mt-1 text-sm">{c.explanation}</p>
            </li>
          ))}
        </ul>
      </section>

      <ReadTracker page={tense} />
      <TestInvite topic={tense} />

      <Button asChild size="lg" variant="outline" className="mt-6 rounded-full px-8">
        <Link href={`/train?tenses=${tense}`}>{t("trainThis")}</Link>
      </Button>
      <Pager locale={locale} id={tense} />
    </article>
  );
}
