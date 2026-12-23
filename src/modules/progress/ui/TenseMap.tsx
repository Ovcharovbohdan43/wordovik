"use client";

import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ENOUGH_ATTEMPTS } from "@/modules/dashboard/mastery";
import { cn } from "@/lib/utils";
import type { TenseAspect, TenseGroup } from "@/modules/tenses/tenses";
import type { TenseCell } from "../types";

const GROUPS: TenseGroup[] = ["past", "present", "future"];
const ASPECTS: TenseAspect[] = ["simple", "continuous", "perfect", "perfect_continuous"];
const ASPECT_NAMES: Record<TenseAspect, string> = {
  simple: "Simple",
  continuous: "Continuous",
  perfect: "Perfect",
  perfect_continuous: "Perfect Continuous",
};

/**
 * Accuracy as a single-hue fill: deeper blue means more answers right. Until there are enough answers to
 * judge, the fill stays pale, so two lucky answers do not look like mastery.
 */
export function cellFill(accuracy: number, attempts: number): string {
  const confidence = Math.min(1, attempts / ENOUGH_ATTEMPTS);
  return `color-mix(in oklab, var(--chart-2) ${Math.round(10 + accuracy * confidence * 50)}%, var(--card))`;
}

/**
 * The 12 tenses laid out as the classic table: time (rows) by aspect (columns). Four columns do not fit a
 * phone, so there the same cells fill a grid column by column, which turns the table on its side.
 */
export function TenseMap({ tenses }: { tenses: TenseCell[] }) {
  const t = useTranslations("progress.tenses");
  const tGroups = useTranslations("reference.groups");
  const format = useFormatter();
  const cell = (g: TenseGroup, a: TenseAspect) => tenses.find((x) => x.group === g && x.aspect === a);

  return (
    <div className="-m-1.5 overflow-x-auto p-1.5">
      <table className="w-full table-fixed border-separate border-spacing-1.5 max-sm:grid max-sm:grid-flow-col min-[360px]:max-sm:grid-cols-[4.75rem_repeat(3,minmax(0,1fr))] max-sm:grid-rows-[auto_repeat(4,auto)] min-[360px]:max-sm:gap-1.5 max-[359px]:gap-1 max-[359px]:grid-cols-[3.6rem_repeat(3,minmax(0,1fr))] sm:min-w-[34rem]">
        <thead className="max-sm:contents">
          <tr className="max-sm:contents">
            <th className="w-24 max-sm:w-auto" />
            {ASPECTS.map((a) => (
              <th key={a} scope="col" className="pb-1 text-left text-xs font-semibold text-muted-foreground max-sm:self-center max-sm:pb-0 max-[359px]:text-[10px]">
                {ASPECT_NAMES[a]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="max-sm:contents">
          {GROUPS.map((g) => (
            <tr key={g} className="max-sm:contents">
              <th scope="row" className="pr-2 text-left text-sm font-semibold max-sm:pr-0 min-[360px]:max-sm:text-xs max-[359px]:text-[10px] max-[359px]:tracking-tighter">
                {tGroups(g)}
              </th>
              {ASPECTS.map((a) => {
                const c = cell(g, a);
                if (!c) return <td key={a} />;
                const started = c.accuracy !== null;
                return (
                  <td key={a} className="p-0">
                    <Link
                      href={`/train?tenses=${c.tenseId}`}
                      data-testid={`tense-cell-${c.tenseId}`}
                      aria-label={`${c.name}: ${started ? t("cellLabel", { accuracy: format.number(c.accuracy!, { style: "percent" }), count: c.attempts }) : t("notStarted")}`}
                      className={cn(
                        "flex h-24 flex-col justify-between rounded-2xl border p-2.5 max-sm:h-20 max-sm:p-2 transition-[filter,transform] hover:-translate-y-0.5 hover:brightness-105",
                        !started && "border-dashed bg-transparent",
                      )}
                      style={started ? { background: cellFill(c.accuracy!, c.attempts) } : undefined}
                    >
                      <span className="flex items-start justify-between gap-1">
                        <span className="text-lg font-extrabold tabular-nums">
                          {started ? format.number(c.accuracy!, { style: "percent" }) : ""}
                        </span>
                        {c.level === "mastered" && <Check className="size-4 text-success" aria-hidden="true" />}
                      </span>
                      {/* On a filled cell grey text loses contrast: use the text color, slightly softened. */}
                      <span className={cn("text-xs leading-tight", started ? "text-foreground/80" : "text-muted-foreground")}>
                        {started ? t("answers", { count: c.attempts }) : t("notStarted")}
                        {started && c.level !== "mastered" && <span className="block text-[11px] max-sm:hidden">{t("needTest")}</span>}
                      </span>
                    </Link>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
