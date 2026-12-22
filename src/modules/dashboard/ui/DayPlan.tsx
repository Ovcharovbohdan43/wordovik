"use client";

import { ArrowRight, CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { TheoryProgress } from "@/modules/grammar/reading";
import type { DashboardData } from "../queries";
import { GoalRing } from "./GoalRing";
import { trainHref } from "./train-href";

/** The whole day in one list: repetitions are part of the words and sentences, not a task of their own. */
export function DayPlan({ data, theory }: { data: Pick<DashboardData, "today" | "wordsToday" | "due" | "recommended">; theory: TheoryProgress }) {
  const t = useTranslations("dashboard");
  const { today, wordsToday, due } = data;
  const freshWords = Math.max(0, wordsToday.goal - wordsToday.introduced);
  const sentencesLeft = Math.max(0, today.goal - today.attempts, due.sentences);
  const topicsLeft = theory.next ? Math.max(0, theory.goal - theory.readToday) : 0;
  const steps = [
    {
      id: "words",
      tone: "blue" as const,
      done: wordsToday.introduced,
      goal: wordsToday.goal,
      title: t("planWords"),
      left: freshWords + due.words,
      text: t("planWordsText", { due: due.words, fresh: freshWords }),
      note: wordsToday.reviewed ? t("ringWordsReviewed", { count: wordsToday.reviewed }) : null,
      href: "/words",
    },
    {
      id: "trainer",
      tone: "primary" as const,
      done: today.attempts,
      goal: today.goal,
      title: t("planTrainer"),
      left: sentencesLeft,
      text: t("planTrainerText", { due: due.sentences, left: sentencesLeft }),
      note: null,
      // Sentences due today may belong to other tenses than the recommended ones.
      href: trainHref([...new Set([...due.sentenceTenses, ...data.recommended])]),
    },
    {
      id: "theory",
      tone: "green" as const,
      done: theory.readToday,
      goal: theory.goal,
      title: t("planTheory"),
      left: topicsLeft,
      text: t("planTheoryText", { count: topicsLeft }),
      note: t("ringTheoryTotal", { read: theory.readTotal, total: theory.total }),
      href: theory.next ? `/reference/${theory.next}` : "/reference",
    },
  ];
  return (
    <section aria-labelledby="plan-title" data-testid="day-plan">
      <h2 id="plan-title" className="mb-3 text-lg font-bold">{t("planTitle")}</h2>
      <ol className="grid gap-3 md:grid-cols-3">
        {steps.map((s) => (
          <li key={s.id} className="min-w-0">
            <Link
              href={s.href}
              data-testid={`ring-${s.id}`}
              className={cn(
                "group flex h-full items-center gap-4 rounded-2xl border bg-card/80 p-3 transition-colors hover:border-primary/60 md:p-4",
                s.left === 0 && "border-success/50",
              )}
            >
              <GoalRing done={s.done} goal={s.goal} tone={s.tone} ariaLabel={`${t("dailyGoal")}: ${s.title}`} testId={`ring-${s.id}`} />
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{s.title}</span>
                {s.left === 0 ? (
                  <span className="mt-0.5 flex items-center gap-1 text-sm font-semibold text-success">
                    <CircleCheck className="size-4" aria-hidden="true" /> {t("planDone")}
                  </span>
                ) : (
                  <span className="mt-0.5 block text-sm">{s.text}</span>
                )}
                {s.note && <span className="mt-0.5 block text-xs text-muted-foreground">{s.note}</span>}
              </span>
              <ArrowRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-0.5 md:hidden lg:block" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
