"use client";

import { Trophy } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { MASTERY_MIN_ACCURACY, MASTERY_MIN_ATTEMPTS } from "@/modules/dashboard/mastery";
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
  const confidence = Math.min(1, attempts / MASTERY_MIN_ATTEMPTS);
  return `color-mix(in oklab, var(--chart-2) ${Math.round(10 + accuracy * confidence * 50)}%, var(--card))`;
}

/** What is left before a tense counts as mastered. */
export function masteryHint(c: Pick<TenseCell, "attempts" | "accuracy" | "level">): { kind: "more"; count: number } | { kind: "accuracy" } | null {
  if (c.level === "mastered" || c.accuracy === null) return null;
  if (c.attempts < MASTERY_MIN_ATTEMPTS) return { kind: "more", count: MASTERY_MIN_ATTEMPTS - c.attempts };
  return c.accuracy < MASTERY_MIN_ACCURACY ? { kind: "accuracy" } : null;
}

/** The 12 tenses laid out as the classic table: time (rows) by aspect (columns). */
export function TenseMap({ tenses }: { tenses: TenseCell[] }) {
  const t = useTranslations("progress.tenses");
  const tGroups = useTranslations("reference.groups");
  const format = useFormatter();
  const cell = (g: TenseGroup, a: TenseAspect) => tenses.find((x) => x.group === g && x.aspect === a);

  return (
    <div className="-m-1.5 overflow-x-auto p-1.5">
      <table className="w-full min-w-[34rem] table-fixed border-separate border-spacing-1.5">
        <thead>
          <tr>
            <th className="w-24" />
            {ASPECTS.map((a) => (
              <th key={a} scope="col" className="pb-1 text-left text-xs font-semibold text-muted-foreground">
                {ASPECT_NAMES[a]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {GROUPS.map((g) => (
            <tr key={g}>
              <th scope="row" className="pr-2 text-left text-sm font-semibold">
                {tGroups(g)}
              </th>
              {ASPECTS.map((a) => {
                const c = cell(g, a);
                if (!c) return <td key={a} />;
                const started = c.accuracy !== null;
                const hint = masteryHint(c);
                return (
                  <td key={a} className="p-0">
                    <Link
                      href={`/train?tenses=${c.tenseId}`}
                      data-testid={`tense-cell-${c.tenseId}`}
                      aria-label={`${c.name}: ${started ? t("cellLabel", { accuracy: format.number(c.accuracy!, { style: "percent" }), count: c.attempts }) : t("notStarted")}`}
                      className={cn(
                        "flex h-24 flex-col justify-between rounded-2xl border p-2.5 transition-[filter,transform] hover:-translate-y-0.5 hover:brightness-105",
                        !started && "border-dashed bg-transparent",
                      )}
                      style={started ? { background: cellFill(c.accuracy!, c.attempts) } : undefined}
                    >
                      <span className="flex items-start justify-between gap-1">
                        <span className="text-lg font-extrabold tabular-nums">
                          {started ? format.number(c.accuracy!, { style: "percent" }) : ""}
                        </span>
                        {c.level === "mastered" && <Trophy className="size-4 text-warning" aria-hidden="true" />}
                      </span>
                      {/* On a filled cell grey text loses contrast: use the text color, slightly softened. */}
                      <span className={cn("text-xs leading-tight", started ? "text-foreground/80" : "text-muted-foreground")}>
                        {started ? t("answers", { count: c.attempts }) : t("notStarted")}
                        {hint && (
                          <span className="block text-[11px]">
                            {hint.kind === "more" ? t("moreToMaster", { count: hint.count }) : t("needAccuracy", { percent: MASTERY_MIN_ACCURACY * 100 })}
                          </span>
                        )}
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
