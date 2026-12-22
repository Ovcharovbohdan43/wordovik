"use client";

import { CalendarDays, Layers, Medal, TrendingUp } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Stagger, StaggerItem } from "@/components/motion";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { MASTERY_MIN_ACCURACY, MASTERY_MIN_ATTEMPTS } from "@/modules/dashboard/mastery";
import type { ProgressData } from "../types";
import { ActivityHeatmap } from "./ActivityHeatmap";
import { MistakesChart, WeakSpot, weakestTense } from "./MistakesChart";
import { TenseMap } from "./TenseMap";
import { WordMemory } from "./WordMemory";

export function ProgressView({ data }: { data: ProgressData }) {
  const t = useTranslations("progress");
  const format = useFormatter();
  const r = data.records;
  const weak = weakestTense(data.tenses);
  const records = [
    { icon: Medal, tone: "text-warning", label: t("records.longestStreak"), value: t("records.days", { count: r.longestStreak }) },
    { icon: CalendarDays, tone: "text-brand-blue", label: t("records.activeDays"), value: format.number(r.activeDays) },
    {
      icon: TrendingUp,
      tone: "text-success",
      label: t("records.bestDay"),
      value: r.bestDay ? format.number(r.bestDay.count) : "0",
      note: r.bestDay
        ? format.dateTime(new Date(`${r.bestDay.day}T12:00:00Z`), { day: "numeric", month: "long", timeZone: "UTC" })
        : t("records.noBestDay"),
    },
    {
      icon: Layers,
      tone: "text-brand",
      label: t("records.total"),
      value: format.number(r.answers + r.reviews),
      note: t("records.totalNote", { answers: r.answers, reviews: r.reviews }),
    },
  ];

  return (
    <Stagger className="flex flex-col gap-6">
      <StaggerItem>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 [&>*]:min-w-0" data-testid="records">
          {records.map((rec) => (
            <Card key={rec.label} className="rounded-2xl">
              <CardContent className="flex flex-col gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                  <rec.icon className={cn("size-4", rec.tone)} aria-hidden="true" />
                  {rec.label}
                </div>
                <div className="text-2xl font-extrabold tabular-nums sm:text-3xl">{rec.value}</div>
                {rec.note && <div className="truncate text-xs text-muted-foreground">{rec.note}</div>}
              </CardContent>
            </Card>
          ))}
        </div>
      </StaggerItem>

      <StaggerItem>
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle>{t("activity.title")}</CardTitle>
            <CardDescription>{t("activity.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <ActivityHeatmap days={data.heatmap} today={data.today} />
          </CardContent>
        </Card>
      </StaggerItem>

      <div className="grid gap-6 lg:grid-cols-5">
        <StaggerItem className="lg:col-span-3">
          <Card className="h-full rounded-3xl">
            <CardHeader>
              <CardTitle>{t("tenses.title")}</CardTitle>
              <CardDescription>{t("tenses.subtitle", { min: MASTERY_MIN_ATTEMPTS, percent: MASTERY_MIN_ACCURACY * 100 })}</CardDescription>
            </CardHeader>
            <CardContent>
              <TenseMap tenses={data.tenses} />
            </CardContent>
          </Card>
        </StaggerItem>
        <StaggerItem className="lg:col-span-2">
          <Card className="flex h-full flex-col rounded-3xl">
            <CardHeader>
              <CardTitle>{t("mistakes.title")}</CardTitle>
              <CardDescription>{t("mistakes.subtitle")}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-6">
              <MistakesChart mistakes={data.mistakes} from={data.mistakesFrom} />
              {weak && (
                <div className="mt-auto">
                  <WeakSpot tense={weak} />
                </div>
              )}
            </CardContent>
          </Card>
        </StaggerItem>
      </div>

      <StaggerItem>
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle>{t("words.title")}</CardTitle>
            <CardDescription>{t("words.subtitle")}</CardDescription>
          </CardHeader>
          <CardContent>
            <WordMemory memory={data.memory} levels={data.levels} current={data.wordLevel} />
          </CardContent>
        </Card>
      </StaggerItem>
    </Stagger>
  );
}
