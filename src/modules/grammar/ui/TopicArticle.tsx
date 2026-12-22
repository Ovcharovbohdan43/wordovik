import { ChevronLeft, CircleCheck, CircleX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import type { TopicReference } from "@/content/reference";
import { getCatalogEntry, type TopicId } from "../catalog";
import { BlockView, RichText } from "./Blocks";
import { LevelBadge } from "./LevelBadge";
import { Contents, localTitle, Pager } from "./PageNav";
import { ReadTracker } from "./ReadTracker";
import { TestInvite } from "@/modules/topic-test/ui/TopicStatus";

export async function TopicArticle({ locale, id, article }: { locale: Locale; id: TopicId; article: TopicReference }) {
  const t = await getTranslations("reference");
  const ref = article;
  const entry = getCatalogEntry(id);
  const related = (
    await Promise.all(ref.related.filter((r) => r !== id).map(async (r) => ({ entry: getCatalogEntry(r), title: await localTitle(locale, r) })))
  ).filter((r): r is { entry: typeof r.entry; title: string } => r.title !== null);
  const h2 = "mb-4 text-2xl font-bold";

  return (
    <article className="mx-auto max-w-3xl">
      <Link href="/reference" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> {t("backToList")}
      </Link>
      <div className="mt-4 flex items-center gap-2">
        <LevelBadge level={entry.level} />
        <span lang="en" className="text-sm font-medium text-muted-foreground">
          {entry.name}
        </span>
      </div>
      <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">{ref.localName}</h1>
      <p id="summary" className="mt-4 text-lg leading-relaxed text-muted-foreground">
        <RichText text={ref.summary} />
      </p>

      <Contents
        items={[...ref.sections.map((x, i) => ({ id: `s${i + 1}`, label: x.heading })), { id: "mistakes", label: t("sections.mistakes") }]}
      />

      {ref.sections.map((s, i) => (
        <section key={i} id={`s${i + 1}`} className="mt-12 scroll-mt-24">
          <h2 className={h2}>{s.heading}</h2>
          <div className="flex flex-col gap-4">
            {s.blocks.map((b, j) => (
              <BlockView key={j} block={b} />
            ))}
          </div>
        </section>
      ))}

      <section id="mistakes" className="mt-12 scroll-mt-24">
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
              <p className="mt-2 text-sm text-muted-foreground">
                <RichText text={m.explanation} />
              </p>
            </div>
          ))}
        </div>
      </section>

      <ReadTracker page={id} />
      <TestInvite topic={id} />

      {related.length > 0 && (
        <section className="mt-12">
          <h2 className={h2}>{t("related")}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {related.map(({ entry: e, title }) => (
              <li key={e.id}>
                <Link href={`/reference/${e.id}`} className="flex h-full flex-col gap-1 rounded-2xl border bg-card p-4 transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <LevelBadge level={e.level} />
                  <span className="font-bold">{title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Pager locale={locale} id={id} />
    </article>
  );
}
