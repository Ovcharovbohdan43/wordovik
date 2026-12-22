"use client";

import { ArrowLeft, CalendarDays, Dumbbell, Layers, Lightbulb, ListChecks, Target, ThumbsUp, Trophy } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Stagger, StaggerItem } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { barWidth } from "@/lib/bar-width";
import { cn } from "@/lib/utils";
import type { WeeklyReportView } from "../types";

const pct = (correct: number, total: number) => (total ? Math.round((correct / total) * 100) : null);

/** "+3" / "−2" with a real minus sign; null when there is nothing to compare with. */
export function signed(delta: number): string {
  return delta > 0 ? `+${delta}` : delta < 0 ? `\u2212${Math.abs(delta)}` : "0";
}

export function ReportView({ report }: { report: WeeklyReportView }) {
  const t = useTranslations("reports");
  const format = useFormatter();
  const { stats: s, content: c } = report;
  const date = (day: string) => format.dateTime(new Date(`${day}T12:00:00Z`), { day: "numeric", month: "long", timeZone: "UTC" });

  const accuracy = pct(s.correct, s.answers);
  const prevAccuracy = pct(s.previous.correct, s.previous.answers);
  const compare = (delta: number | null, unit = "") =>
    delta === null ? t("stats.noPrev") : delta === 0 ? t("stats.same") : t("stats.vsPrev", { delta: `${signed(delta)}${unit}` });

  const tiles = [
    {
      icon: Layers,
      tone: "text-brand",
      label: t("stats.answers"),
      value: format.number(s.answers),
      note: compare(s.previous.answers ? s.answers - s.previous.answers : null),
    },
    {
      icon: Target,
      tone: "text-success",
      label: t("stats.accuracy"),
      value: accuracy === null ? "0%" : `${accuracy}%`,
      note: compare(accuracy !== null && prevAccuracy !== null ? accuracy - prevAccuracy : null, t("stats.points")),
    },
    {
      icon: CalendarDays,
      tone: "text-brand-blue",
      label: t("stats.activeDays"),
      value: t("stats.activeOf", { count: s.activeDays }),
      note: t("stats.bestRun", { count: s.bestRun }),
    },
    {
      icon: Trophy,
      tone: "text-warning",
      label: t("stats.words"),
      value: format.number(s.words.reviews),
      note: t("stats.wordsNote", { introduced: s.words.introduced, strong: s.words.strong }),
    },
  ];
  const maxDay = Math.max(1, ...s.days.map((d) => d.answers + d.reviews));

  return (
    <Stagger className="space-y-6">
      <StaggerItem>
        <section className="rounded-3xl border bg-gradient-to-br from-accent/70 via-card to-card p-6 shadow-sm sm:p-8">
          <p className="text-sm font-semibold text-primary">{t("range", { from: date(s.weekStart), to: date(s.weekEnd) })}</p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{c.headline}</h1>
          <p className="mt-3 max-w-3xl text-lg text-muted-foreground">{c.summary}</p>
        </section>
      </StaggerItem>

      <StaggerItem>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {tiles.map((tile) => (
            <div key={tile.label} className="rounded-3xl border bg-card p-5 shadow-sm">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <tile.icon className={cn("size-4", tile.tone)} aria-hidden="true" />
                {tile.label}
              </div>
              <p className="mt-2 text-3xl font-extrabold tabular-nums">{tile.value}</p>
              <p className="mt-1 text-xs text-muted-foreground">{tile.note}</p>
            </div>
          ))}
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid items-start gap-6 lg:grid-cols-2">
          <Card className="rounded-3xl" data-testid="strengths">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <ThumbsUp className="size-5 text-success" aria-hidden="true" /> {t("strengths")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {c.strengths.map((p) => (
                  <li key={p.title}>
                    <p className="font-semibold">{p.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{p.detail}</p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="rounded-3xl" data-testid="weaknesses">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="size-5 text-warning" aria-hidden="true" /> {t("weaknesses")}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-4">
                {c.weaknesses.map((p) => (
                  <li key={p.title}>
                    <p className="font-semibold">{p.title}</p>
                    <p className="mt-0.5 text-sm text-muted-foreground">{p.detail}</p>
                    <p className="mt-2 flex gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-sm">
                      <Lightbulb className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
                      <span>
                        <span className="sr-only">{t("tip")}: </span>
                        {p.tip}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </StaggerItem>

      <StaggerItem>
        <div className="grid items-start gap-6 lg:grid-cols-[1.1fr_1fr]">
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-lg">{t("tenses")}</CardTitle>
            </CardHeader>
            <CardContent>
              {s.tenses.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noTenses")}</p>
              ) : (
                <ul className="space-y-3">
                  {s.tenses.map((tense) => (
                    <li key={tense.tenseId} className="flex items-center gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline justify-between gap-2 text-sm">
                          <span className="truncate font-semibold">{tense.name}</span>
                          <span className="shrink-0 tabular-nums text-muted-foreground">
                            {t("tenseRow", { correct: tense.correct, attempts: tense.attempts })}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-[var(--chart-2)]"
                            style={{ width: `${barWidth(tense.correct, tense.attempts)}%` }}
                          />
                        </div>
                      </div>
                      <Button asChild size="icon" variant="ghost" className="size-8 rounded-full">
                        <Link href={`/train?tenses=${tense.tenseId}`} aria-label={t("train", { tense: tense.name })}>
                          <Dumbbell className="size-4" />
                        </Link>
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            <Card className="rounded-3xl">
              <CardHeader>
                <CardTitle className="text-lg">{t("days")}</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex h-28 items-end gap-2" aria-hidden="true">
                  {s.days.map((d) => {
                    const total = d.answers + d.reviews;
                    return (
                      <div key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                        <div
                          title={t("dayValue", { answers: d.answers, reviews: d.reviews })}
                          className={cn("w-full max-w-9 rounded-md", total ? "bg-[var(--chart-1)]" : "bg-muted")}
                          style={{ height: total ? `${Math.max(8, (total / maxDay) * 100)}%` : "4px" }}
                        />
                        <span className="text-xs text-muted-foreground">
                          {format.dateTime(new Date(`${d.day}T12:00:00Z`), { weekday: "short", timeZone: "UTC" })}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <table className="sr-only">
                  <tbody>
                    {s.days.map((d) => (
                      <tr key={d.day}>
                        <th scope="row">{date(d.day)}</th>
                        <td>{t("dayValue", { answers: d.answers, reviews: d.reviews })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>

            <Card className="rounded-3xl" data-testid="next-week">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <ListChecks className="size-5 text-primary" aria-hidden="true" /> {t("nextWeek")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ol className="space-y-2.5">
                  {c.nextWeek.map((step, i) => (
                    <li key={step} className="flex gap-3 text-sm">
                      <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary">
                        {i + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          </div>
        </div>
      </StaggerItem>

      <StaggerItem>
        <Button asChild variant="outline" className="rounded-full">
          <Link href="/progress">
            <ArrowLeft /> {t("back")}
          </Link>
        </Button>
      </StaggerItem>
    </Stagger>
  );
}
