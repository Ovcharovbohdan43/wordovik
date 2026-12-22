"use client";

import { CircleCheck, Crosshair, Repeat, TrendingDown, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import { getTense } from "@/modules/tenses/tenses";
import type { Fixed, Pattern } from "../learner";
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

/** The mistakes the trainer has noticed and is working on right now, and the ones just overcome. */
export function FocusPanel({ patterns, fixed = [] }: { patterns: readonly Pattern[]; fixed?: readonly Fixed[] }) {
  const t = useTranslations("train.coach");
  const te = useTranslations("errorTypes");
  if (!patterns.length && !fixed.length) return null;
  return (
    <section aria-label={t("panel")} data-testid="focus-panel" className="mb-4 flex flex-col gap-1.5 rounded-2xl border border-brand-blue/40 bg-brand-blue/10 px-4 py-3 text-sm">
      {patterns.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="flex items-center gap-1.5 font-semibold">
            <Crosshair className="size-4 text-brand-blue dark:text-sky-300" aria-hidden="true" />
            {t("focusTitle")}
          </span>
          {patterns.map((p) =>
            p.kind === "error" ? (
              <span key={p.type}>
                {te(p.type).toLowerCase()}
                {p.cues.length > 0 && (
                  <>
                    {" "}
                    <span lang="en" className="font-semibold">{p.cues.join(", ")}</span>
                  </>
                )}{" "}
                {t("times", { count: p.count })}
              </span>
            ) : (
              <span key={p.tenses.join()}>
                <Pair tenses={p.tenses} /> {t("times", { count: p.count })}
              </span>
            ),
          )}
        </div>
      )}
      {fixed.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5" data-testid="fixed-mistakes">
          <span className="flex items-center gap-1.5 font-semibold">
            <CircleCheck className="size-4 text-success" aria-hidden="true" />
            {t("fixedTitle")}
          </span>
          {fixed.map((f) => (f.kind === "error" ? <span key={f.type}>{te(f.type).toLowerCase()}</span> : <Pair key={f.tenses.join()} tenses={f.tenses} />))}
        </div>
      )}
    </section>
  );
}

function Pair({ tenses }: { tenses: Extract<Fixed, { kind: "confusion" }>["tenses"] }) {
  const t = useTranslations("train.coach");
  return <span>{t.rich("pair", { a: () => <TenseLink id={tenses[0]} />, b: () => <TenseLink id={tenses[1]} /> })}</span>;
}

function TenseLink({ id }: { id: Parameters<typeof getTense>[0] }) {
  return (
    <Link href={`/reference/${id}#comparison`} target="_blank" lang="en" className="font-semibold underline underline-offset-2 hover:no-underline">
      {getTense(id).name}
    </Link>
  );
}
