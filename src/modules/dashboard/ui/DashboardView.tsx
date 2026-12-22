"use client";

import { motion } from "motion/react";
import { ArrowRight, BookOpen, CircleCheck, CircleX, Flame, Target, Trophy, MessageSquareText } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { AnimatedNumber, Stagger, StaggerItem } from "@/components/motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { TENSES, type TenseGroup, type TenseId } from "@/modules/tenses/tenses";
import type { TheoryProgress } from "@/modules/grammar/reading";
import type { DashboardData } from "../queries";
import { GoalRing } from "./GoalRing";
import { MasteryBadge } from "./MasteryBadge";
import { MasteryBar, MasteryLegend } from "./MasteryBar";
import { WeekChart } from "./WeekChart";

export type DashboardViewData = Omit<DashboardData, "recent"> & {
  recent: Array<Omit<DashboardData["recent"][number], "createdAt"> & { createdAt: string }>;
};

interface Props {
  name: string;
  data: DashboardViewData;
  /** Localized tense names from the reference, e.g. "Простое прошедшее время". */
  localNames: Record<TenseId, string>;
  /** Reference pages read: today against the daily goal, and in total. */
  theory: TheoryProgress;
  now: string;
}

const GROUPS: TenseGroup[] = ["present", "past", "future"];
const trainHref = (ids: readonly string[]) => `/train?tenses=${ids.join(",")}`;
const tenseName = (id: string) => TENSES.find((t) => t.id === id)?.name ?? id;

export function DashboardView({ name, data, localNames, theory, now }: Props) {
  const t = useTranslations("dashboard");
  const tr = useTranslations("reference");
  const format = useFormatter();
  const isNew = data.totals.attempts === 0;
  const left = Math.max(0, data.today.goal - data.today.attempts);
  const subtitle = isNew ? t("subtitleNew") : left === 0 ? t("subtitleDone") : t("subtitleLeft", { left });
  const percent = (v: number) => format.number(v / 100, { style: "percent", maximumFractionDigits: 0 });

  return (
    <Stagger className="flex flex-col gap-6">
      {/* Hero */}
      <StaggerItem>
        <section className="relative overflow-hidden rounded-3xl border bg-gradient-to-br from-accent/70 via-card to-card p-6 shadow-sm sm:p-8">
          <div className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-brand/15 blur-3xl" />
          <div className="relative grid items-center gap-8 md:grid-cols-[1fr_auto] [&>*]:min-w-0">
            <div className="max-w-xl">
              <h1 className="text-3xl font-extrabold sm:text-4xl">{t("greeting", { name })}</h1>
              <p className="mt-2 text-base text-muted-foreground sm:text-lg">{subtitle}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button asChild size="lg" className="group rounded-full px-6 shadow-md shadow-primary/20">
                  <Link href={trainHref(data.recommended)}>
                    {isNew ? t("startFirst") : t("continue")}
                    <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-full px-6">
                  <Link href="/reference">
                    <BookOpen /> {tr("title")}
                  </Link>
                </Button>
              </div>
            </div>
            <div className="flex justify-center gap-1 sm:gap-4">
              <GoalRing
                done={data.today.attempts}
                goal={data.today.goal}
                label={t("ringTrainer")}
                ariaLabel={`${t("dailyGoal")}: ${t("ringTrainer")}`}
                unit={t("ringTrainerUnit")}
                href={trainHref(data.recommended)}
                testId="ring-trainer"
              />
              <GoalRing
                done={data.wordsToday.introduced}
                goal={data.wordsToday.goal}
                label={t("ringWords")}
                ariaLabel={`${t("dailyGoal")}: ${t("ringWords")}`}
                unit={t("ringWordsUnit")}
                caption={data.wordsToday.reviewed ? t("ringWordsReviewed", { count: data.wordsToday.reviewed }) : undefined}
                href="/words"
                tone="blue"
                testId="ring-words"
              />
              <GoalRing
                done={theory.readToday}
                goal={theory.goal}
                label={t("ringTheory")}
                ariaLabel={`${t("dailyGoal")}: ${t("ringTheory")}`}
                unit={t("ringTheoryUnit", { count: theory.goal })}
                caption={t("ringTheoryTotal", { read: theory.readTotal, total: theory.total })}
                href={theory.next ? `/reference/${theory.next}` : "/reference"}
                tone="green"
                testId="ring-theory"
              />
            </div>
          </div>
        </section>
      </StaggerItem>

      {data.due.words + data.due.sentences > 0 && (
        <StaggerItem>
          <section aria-labelledby="due-title" data-testid="due-today">
            <h2 id="due-title" className="text-xl font-bold">{t("dueTitle")}</h2>
            <p className="mb-3 text-sm text-muted-foreground">{t("dueText")}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              {data.due.words > 0 && <DueLink href="/words" icon={BookOpen} label={t("dueWords", { count: data.due.words })} action={t("dueStart")} />}
              {data.due.sentences > 0 && (
                <DueLink
                  href={trainHref(data.due.sentenceTenses)}
                  icon={MessageSquareText}
                  label={t("dueSentences", { count: data.due.sentences })}
                  action={t("dueStart")}
                />
              )}
            </div>
          </section>
        </StaggerItem>
      )}

      {isNew ? (
        <StaggerItem>
          <Card className="rounded-3xl">
            <CardHeader>
              <CardTitle className="text-xl">{t("emptyTitle")}</CardTitle>
              <CardDescription className="text-base">{t("emptyText")}</CardDescription>
            </CardHeader>
          </Card>
        </StaggerItem>
      ) : (
        <>
          {/* Stat tiles */}
          <StaggerItem>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 [&>*]:min-w-0">
              <StatTile icon={Flame} tone="text-brand" label={t("statStreak")}>
                <AnimatedNumber value={data.streak} format={(n) => t("streakDays", { count: Math.round(n) })} />
              </StatTile>
              <StatTile icon={MessageSquareText} tone="text-brand-blue" label={t("statAnswers")}>
                <AnimatedNumber value={data.totals.attempts} format={(n) => format.number(Math.round(n))} />
              </StatTile>
              <StatTile icon={Target} tone="text-success" label={t("statAccuracy")}>
                <AnimatedNumber value={(data.totals.accuracy ?? 0) * 100} format={percent} />
              </StatTile>
              <StatTile icon={Trophy} tone="text-warning" label={t("statMastered")}>
                <AnimatedNumber value={data.masteredCount} />
                <span className="ml-1.5 text-base font-semibold text-muted-foreground">
                  {t("masteredOf", { total: data.tenses.length })}
                </span>
              </StatTile>
            </div>
          </StaggerItem>

          <div className="grid gap-6 lg:grid-cols-5 [&>*]:min-w-0">
            <StaggerItem className="lg:col-span-3">
              <Card className="h-full rounded-3xl">
                <CardHeader>
                  <CardTitle>{t("weekTitle")}</CardTitle>
                  <CardDescription>{t("weekSubtitle")}</CardDescription>
                </CardHeader>
                <CardContent>
                  <WeekChart week={data.week} today={now.slice(0, 10)} />
                </CardContent>
              </Card>
            </StaggerItem>

            <StaggerItem className="lg:col-span-2">
              <Card className="h-full rounded-3xl">
                <CardHeader>
                  <CardTitle>{t("recentTitle")}</CardTitle>
                  <CardAction>
                    <Button asChild variant="ghost" size="sm" className="-mr-2 -mt-1 rounded-full text-muted-foreground">
                      <Link href="/progress">
                        {t("allProgress")} <ArrowRight />
                      </Link>
                    </Button>
                  </CardAction>
                </CardHeader>
                <CardContent>
                  <ul className="flex flex-col gap-1">
                    {data.recent.map((r) => (
                      <li key={r.id} className="flex items-start gap-3 rounded-xl p-2 hover:bg-muted/60">
                        {r.isCorrect ? (
                          <CircleCheck className="mt-0.5 size-5 shrink-0 text-success" aria-label={t("correct")} />
                        ) : (
                          <CircleX className="mt-0.5 size-5 shrink-0 text-destructive" aria-label={t("incorrect")} />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium" lang="en">
                            {r.answer}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">{r.sourceText}</p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-1">
                          <Badge variant="secondary" className="text-[11px]">
                            {tenseName(r.tenseId)}
                          </Badge>
                          <span className="text-[11px] text-muted-foreground">
                            {format.relativeTime(new Date(r.createdAt), new Date(now))}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </StaggerItem>
          </div>
        </>
      )}

      {/* Recommended */}
      <StaggerItem>
        <section>
          <div className="mb-3">
            <h2 className="text-xl font-bold">{t("recommendedTitle")}</h2>
            <p className="text-sm text-muted-foreground">{t("recommendedSubtitle")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3 [&>*]:min-w-0">
            {data.recommended.map((id) => {
              const tense = data.tenses.find((x) => x.tenseId === id)!;
              return (
                <motion.div key={id} whileHover={{ y: -3 }} transition={{ type: "spring", stiffness: 400, damping: 25 }}>
                  <Card className="h-full rounded-2xl transition-shadow hover:shadow-md">
                    <CardContent className="flex h-full flex-col gap-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-bold">{tense.name}</div>
                          <div className="text-sm text-muted-foreground">{localNames[id]}</div>
                        </div>
                        <MasteryBadge level={tense.level} />
                      </div>
                      <MasteryBar attempts={tense.attempts} correct={tense.correct} />
                      <Button asChild variant="secondary" size="sm" className="mt-auto w-full rounded-full">
                        <Link href={trainHref([id])}>{t("train")}</Link>
                      </Button>
                    </CardContent>
                  </Card>
                </motion.div>
              );
            })}
          </div>
        </section>
      </StaggerItem>

      {/* Mastery grid */}
      <StaggerItem>
        <Card className="rounded-3xl">
          <CardHeader>
            <CardTitle>{t("masteryTitle")}</CardTitle>
            <CardDescription>{t("masterySubtitle")}</CardDescription>
            <CardAction>
              <MasteryLegend />
            </CardAction>
          </CardHeader>
          <CardContent className="grid gap-6 md:grid-cols-3 [&>*]:min-w-0">
            {GROUPS.map((group) => (
              <div key={group}>
                <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {tr(`groups.${group}`)}
                </h3>
                <ul className="flex flex-col gap-1">
                  {data.tenses
                    .filter((x) => x.group === group)
                    .sort((a, b) => TENSES.findIndex((t) => t.id === a.tenseId) - TENSES.findIndex((t) => t.id === b.tenseId))
                    .map((tense) => (
                      <li key={tense.tenseId}>
                        <Link
                          href={trainHref([tense.tenseId])}
                          className="block rounded-xl p-2.5 transition-colors hover:bg-muted/70"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold">{tense.name}</span>
                            <MasteryBadge level={tense.level} />
                          </div>
                          <MasteryBar attempts={tense.attempts} correct={tense.correct} className="mt-2" />
                          <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                            <span>{t("answersCount", { count: tense.attempts })}</span>
                            {tense.accuracy !== null && <span className="tabular-nums">{percent(tense.accuracy * 100)}</span>}
                          </div>
                        </Link>
                      </li>
                    ))}
                </ul>
              </div>
            ))}
          </CardContent>
        </Card>
      </StaggerItem>
    </Stagger>
  );
}

function DueLink({ href, icon: Icon, label, action }: { href: string; icon: typeof Flame; label: string; action: string }) {
  return (
    <Link href={href} className="group flex items-center gap-3 rounded-2xl border bg-card p-4 shadow-sm transition-shadow hover:shadow-md">
      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-accent">
        <Icon className="size-5 text-primary" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1 text-lg font-extrabold">{label}</span>
      <span className="flex items-center gap-1 text-sm font-semibold text-primary">
        {action} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </span>
    </Link>
  );
}

function StatTile({
  icon: Icon,
  tone,
  label,
  children,
}: {
  icon: typeof Flame;
  tone: string;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="rounded-2xl">
      <CardContent className="flex flex-col gap-3">
        <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted">
            <Icon className={cn("size-4", tone)} aria-hidden="true" />
          </span>
          {label}
        </div>
        <div className="flex items-baseline text-2xl font-extrabold sm:text-3xl">{children}</div>
      </CardContent>
    </Card>
  );
}
