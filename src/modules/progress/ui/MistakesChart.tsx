"use client";

import { BookOpen, Dumbbell, Target } from "lucide-react";
import { motion } from "motion/react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { MistakeCount, TenseCell } from "../types";

/** The started tense with the lowest accuracy (at least a few answers, below mastery level). */
export function weakestTense(tenses: TenseCell[], minAttempts = 3): TenseCell | null {
  const candidates = tenses.filter((t) => t.accuracy !== null && t.attempts >= minAttempts && t.level !== "mastered");
  return candidates.sort((a, b) => a.accuracy! - b.accuracy! || b.attempts - a.attempts)[0] ?? null;
}

export function WeakSpot({ tense }: { tense: TenseCell }) {
  const t = useTranslations("progress.weakSpot");
  const format = useFormatter();
  return (
    <div className="rounded-2xl bg-muted/60 p-4" data-testid="weak-spot">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <Target className="size-4 text-brand" aria-hidden="true" /> {t("title")}
      </div>
      <p className="mt-1 text-sm text-muted-foreground">
        {t("text", { tense: tense.name, accuracy: format.number(tense.accuracy!, { style: "percent" }), count: tense.attempts })}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button asChild size="sm" className="rounded-full">
          <Link href={`/train?tenses=${tense.tenseId}`}>
            <Dumbbell /> {t("train")}
          </Link>
        </Button>
        <Button asChild size="sm" variant="outline" className="rounded-full">
          <Link href={`/reference/${tense.tenseId}`}>
            <BookOpen /> {t("rule")}
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** Ranked horizontal bars, one series: how often each kind of mistake shows up in wrong answers. */
export function MistakesChart({ mistakes, from }: { mistakes: MistakeCount[]; from: number }) {
  const t = useTranslations("progress.mistakes");
  const tTypes = useTranslations("errorTypes");
  const format = useFormatter();
  if (!mistakes.length) return <p className="py-8 text-center text-sm text-muted-foreground">{t("empty")}</p>;
  const max = mistakes[0]!.count;
  const shown = mistakes.slice(0, 6);

  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col gap-3" data-testid="mistakes">
        {shown.map((m, i) => (
          <li key={m.type}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium">{tTypes(m.type)}</span>
              <span className="tabular-nums text-muted-foreground">
                {t("share", { count: m.count, share: format.number(m.count / from, { style: "percent" }) })}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-muted">
              <motion.div
                className="h-full rounded-full bg-chart-1"
                initial={{ width: 0 }}
                animate={{ width: `${(m.count / max) * 100}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 20, delay: 0.1 + i * 0.05 }}
              />
            </div>
          </li>
        ))}
      </ul>
      <p className="text-xs text-muted-foreground">{t("note", { count: from })}</p>
    </div>
  );
}
