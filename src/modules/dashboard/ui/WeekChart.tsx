"use client";

import { motion } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { DayActivity } from "../queries";

const asDate = (day: string) => new Date(`${day}T12:00:00Z`);

/** Single-series bar chart: answers per day. One hue, no legend; tooltip per bar; table for screen readers. */
export function WeekChart({ week, today }: { week: DayActivity[]; today: string }) {
  const t = useTranslations("dashboard");
  const format = useFormatter();
  const max = Math.max(1, ...week.map((d) => d.attempts));

  return (
    <div>
      <div className="relative flex h-44 items-end gap-1.5 border-b border-border pt-6 sm:gap-2 lg:h-64" aria-hidden="true">
        <span className="absolute right-0 top-0 text-xs tabular-nums text-muted-foreground">{max}</span>
        <div className="pointer-events-none absolute inset-x-0 top-6 border-t border-dashed border-border" />
        {week.map((d, i) => {
          const pct = (d.attempts / max) * 100;
          return (
            <Tooltip key={d.day}>
              <TooltipTrigger asChild>
                <div className="group flex h-full flex-1 cursor-default items-end justify-center rounded-t-md hover:bg-muted/50">
                  {d.attempts > 0 ? (
                    <motion.div
                      className="w-full max-w-10 rounded-t-[4px] bg-chart-1 transition-[filter] group-hover:brightness-110"
                      initial={{ height: 0 }}
                      animate={{ height: `${pct}%` }}
                      transition={{ type: "spring", stiffness: 140, damping: 20, delay: 0.15 + i * 0.05 }}
                    />
                  ) : (
                    <div className="h-[3px] w-full max-w-10 rounded-t-[2px] bg-muted" />
                  )}
                </div>
              </TooltipTrigger>
              <TooltipContent>
                <div className="font-semibold">
                  {format.dateTime(asDate(d.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}
                </div>
                <div>{t("weekTooltip", { count: d.attempts, correct: d.correct })}</div>
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
      <div className="mt-2 flex gap-1.5 sm:gap-2" aria-hidden="true">
        {week.map((d) => (
          <span
            key={d.day}
            className={cn(
              "flex-1 text-center text-xs capitalize",
              d.day === today ? "font-bold text-foreground" : "text-muted-foreground",
            )}
          >
            {d.day === today ? t("today") : format.dateTime(asDate(d.day), { weekday: "short", timeZone: "UTC" })}
          </span>
        ))}
      </div>
      <div className="sr-only">
        <table>
          <caption>{t("weekTitle")}</caption>
          <thead>
            <tr>
              <th>{t("weekTableDay")}</th>
              <th>{t("weekTableAnswers")}</th>
              <th>{t("weekTableCorrect")}</th>
            </tr>
          </thead>
          <tbody>
            {week.map((d) => (
              <tr key={d.day}>
                <td>{format.dateTime(asDate(d.day), { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}</td>
                <td>{d.attempts}</td>
                <td>{d.correct}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
