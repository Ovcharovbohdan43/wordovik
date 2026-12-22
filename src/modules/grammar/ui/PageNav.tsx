import { ChevronLeft, ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { findTopicReference, loadTenseReference } from "@/content/reference";
import { CATALOG, isTopicId, type GrammarPageId } from "../catalog";

/** Local title of a reference page, or null for a topic whose article is not written yet. */
export async function localTitle(locale: Locale, id: GrammarPageId): Promise<string | null> {
  return isTopicId(id) ? ((await findTopicReference(locale, id))?.localName ?? null) : (await loadTenseReference(locale, id)).localName;
}

/** Nearest neighbour in reading order that has an article. */
async function neighbour(locale: Locale, from: number, step: 1 | -1) {
  for (let i = from + step; i >= 0 && i < CATALOG.length; i += step) {
    const title = await localTitle(locale, CATALOG[i]!.id);
    if (title) return { entry: CATALOG[i]!, title };
  }
  return null;
}

/** Table of contents of a reference page. */
export async function Contents({ items }: { items: ReadonlyArray<{ id: string; label: string }> }) {
  const t = await getTranslations("reference");
  return (
    <nav aria-label={t("contents")} className="mt-8 rounded-2xl border bg-card p-4">
      <div className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("contents")}</div>
      <ol className="grid gap-1 text-sm sm:grid-cols-2">
        {items.map((item, i) => (
          <li key={item.id}>
            <a href={`#${item.id}`} className="hover:text-primary hover:underline">
              {i + 1}. {item.label}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** Previous and next page in reading order. */
export async function Pager({ locale, id }: { locale: Locale; id: GrammarPageId }) {
  const t = await getTranslations("reference");
  const index = CATALOG.findIndex((e) => e.id === id);
  const [prev, next] = await Promise.all([neighbour(locale, index, -1), neighbour(locale, index, 1)]);
  return (
    <nav aria-label={t("pager")} className="mt-12 grid gap-3 border-t pt-6 sm:grid-cols-2">
      {prev ? (
        <Link href={`/reference/${prev.entry.id}`} className="group flex items-center gap-2 rounded-2xl p-3 hover:bg-muted">
          <ChevronLeft className="size-4 shrink-0 text-muted-foreground" />
          <span>
            <span className="block text-xs text-muted-foreground">{t("previous")}</span>
            <span className="font-semibold">{prev.title}</span>
          </span>
        </Link>
      ) : (
        <span />
      )}
      {next && (
        <Link href={`/reference/${next.entry.id}`} className="group flex items-center justify-end gap-2 rounded-2xl p-3 text-right hover:bg-muted">
          <span>
            <span className="block text-xs text-muted-foreground">{t("next")}</span>
            <span className="font-semibold">{next.title}</span>
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
        </Link>
      )}
    </nav>
  );
}
