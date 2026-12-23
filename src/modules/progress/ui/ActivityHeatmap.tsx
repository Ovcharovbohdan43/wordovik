"use client";

import { useFormatter, useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import type { HeatmapDay } from "../types";

const asDate = (day: string) => new Date(`${day}T12:00:00Z`);
/** Sequential, one hue: the empty cell is the track, then four steps of the brand series color. */
const STEPS = ["var(--muted)", ...[30, 55, 80, 100].map((p) => `color-mix(in oklab, var(--chart-1) ${p}%, var(--muted))`)];

export function stepFor(count: number, max: number): number {
  if (count <= 0 || max <= 0) return 0;
  return Math.min(4, Math.max(1, Math.ceil((count / max) * 4)));
}

/** Calendar of the last half year: a column per week (Monday on top), color by answers + word reviews. */
export function ActivityHeatmap({ days, today }: { days: HeatmapDay[]; today: string }) {
  const t = useTranslations("progress.activity");
  const format = useFormatter();
  const max = Math.max(0, ...days.map((d) => d.answers + d.reviews));
  const weeks: HeatmapDay[][] = [];
  days.forEach((d, i) => {
    if (i % 7 === 0) weeks.push([]);
    weeks[weeks.length - 1]!.push(d);
  });
  const active = days.filter((d) => d.answers + d.reviews > 0);
  const weekdayLabels = [0, 2, 4].map((i) => format.dateTime(asDate(days[i]?.day ?? today), { weekday: "short", timeZone: "UTC" }));

  return (
    <div>
      <div className="-m-1.5 overflow-x-auto p-1.5">
        <div className="grid min-w-[36rem] gap-x-1 gap-y-1.5" style={{ gridTemplateColumns: `1.75rem repeat(${weeks.length}, minmax(0, 1fr))` }} aria-hidden="true">
          <span />
          {weeks.map((week) => {
            // A month is named above the week that holds its first day.
            const firstOfMonth = week.find((d) => d.day.endsWith("-01"));
            return (
              <span key={week[0]!.day} className="overflow-visible whitespace-nowrap text-xs capitalize text-muted-foreground">
                {firstOfMonth ? format.dateTime(asDate(firstOfMonth.day), { month: "short", timeZone: "UTC" }) : ""}
              </span>
            );
          })}
          <div className="grid grid-rows-7 gap-1 text-[10px] text-muted-foreground">
            <span className="row-start-1 self-center">{weekdayLabels[0]}</span>
            <span className="row-start-3 self-center">{weekdayLabels[1]}</span>
            <span className="row-start-5 self-center">{weekdayLabels[2]}</span>
          </div>
          {weeks.map((week) => (
            <div key={week[0]!.day} className="grid grid-rows-7 gap-1">
              {week.map((d) => {
                const total = d.answers + d.reviews;
                return (
                  <Tooltip key={d.day}>
                    <TooltipTrigger asChild>
                      <div
                        data-testid="heatmap-cell"
                        data-step={stepFor(total, max)}
                        className={`aspect-square max-h-7 w-full rounded-[4px] ${d.day === today ? "ring-2 ring-foreground/60 ring-offset-1 ring-offset-card" : ""}`}
                        style={{ background: STEPS[stepFor(total, max)] }}
                      />
                    </TooltipTrigger>
                    <TooltipContent>
                      <div className="font-semibold">
                        {format.dateTime(asDate(d.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
                      </div>
                      {total ? <div>{t("tooltip", { answers: d.answers, reviews: d.reviews })}</div> : <div>{t("tooltipEmpty")}</div>}
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center justify-end gap-1.5 text-xs text-muted-foreground" aria-hidden="true">
        {t("less")}
        {STEPS.map((bg) => (
          <span key={bg} className="size-3 rounded-[3px]" style={{ background: bg }} />
        ))}
        {t("more")}
      </div>
      {/* The wrapper is hidden, not the table: a table never gets narrower than its text and would widen the page. */}
      <div className="sr-only">
        <table>
          <caption>{t("tableCaption", { count: active.length })}</caption>
          <thead>
            <tr>
              <th>{t("tableDay")}</th>
              <th>{t("tableAnswers")}</th>
              <th>{t("tableReviews")}</th>
            </tr>
          </thead>
          <tbody>
            {active.map((d) => (
              <tr key={d.day}>
                <td>{format.dateTime(asDate(d.day), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}</td>
                <td>{d.answers}</td>
                <td>{d.reviews}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
