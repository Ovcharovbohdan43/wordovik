"use client";

import { Crosshair, Repeat, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { getTense } from "@/modules/tenses/tenses";
import type { Pattern } from "../learner";
import type { PickReason } from "../policy";

const ICON: Record<PickReason["kind"], LucideIcon | null> = {
  retry: Repeat,
  review: Repeat,
  error: Crosshair,
  confusion: Crosshair,
  easier: TrendingDown,
  harder: TrendingUp,
  new: null,
};

/** Why this sentence came up. Never names the tense: that would give the answer away. */
export function ReasonBadge({ reason }: { reason: PickReason }) {
  const t = useTranslations("train.coach");
  const te = useTranslations("errorTypes");
  const Icon = ICON[reason.kind];
  if (!Icon) return null;
  return (
    <Badge variant="outline" className="h-6" data-testid="pick-reason">
      <Icon aria-hidden="true" />
      {reason.kind === "error" ? t("error", { type: te(reason.type).toLowerCase() }) : t(reason.kind)}
    </Badge>
  );
}

/** The mistakes the trainer has noticed and is working on right now. */
export function FocusPanel({ patterns }: { patterns: readonly Pattern[] }) {
  const t = useTranslations("train.coach");
  const te = useTranslations("errorTypes");
  if (!patterns.length) return null;
  return (
    <section aria-label={t("focusTitle")} data-testid="focus-panel" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-brand-blue/40 bg-brand-blue/10 px-4 py-3 text-sm">
      <span className="flex items-center gap-1.5 font-semibold">
        <Crosshair className="size-4 text-brand-blue dark:text-sky-300" aria-hidden="true" />
        {t("focusTitle")}
      </span>
      {patterns.map((p) =>
        p.kind === "error" ? (
          <span key={p.type}>{t("focusError", { type: te(p.type).toLowerCase(), count: p.count })}</span>
        ) : (
          <span key={p.tenses.join()}>
            {t.rich("focusConfusion", {
              count: p.count,
              a: () => <TenseLink id={p.tenses[0]} />,
              b: () => <TenseLink id={p.tenses[1]} />,
            })}
          </span>
        ),
      )}
    </section>
  );
}

function TenseLink({ id }: { id: Parameters<typeof getTense>[0] }) {
  return (
    <Link href={`/reference/${id}#comparison`} target="_blank" lang="en" className="font-semibold underline underline-offset-2 hover:no-underline">
      {getTense(id).name}
    </Link>
  );
}
