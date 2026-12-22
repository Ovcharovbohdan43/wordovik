"use client";

import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { MASTERY_MIN_ATTEMPTS } from "../mastery";

const EASE = [0.22, 1, 0.36, 1] as const;

/**
 * Progress toward mastery in one bar.
 * Width: answers so far against the 10 needed (full once there are enough).
 * Fill: split into correct and wrong answers, so "1 answer, 100%" no longer looks done
 * and "4 answers, 0%" no longer looks like nothing happened.
 */
export function MasteryBar({ attempts, correct, className }: { attempts: number; correct: number; className?: string }) {
  const t = useTranslations("dashboard");
  const filled = Math.min(1, attempts / MASTERY_MIN_ATTEMPTS);
  const correctShare = attempts ? correct / attempts : 0;
  return (
    <div
      role="img"
      aria-label={t("barLabel", { count: attempts, correct })}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <motion.div
        className="flex h-full gap-[2px]"
        initial={{ width: 0 }}
        animate={{ width: `${filled * 100}%` }}
        transition={{ duration: 0.9, ease: EASE, delay: 0.3 }}
      >
        {correct > 0 && <div className="h-full rounded-full bg-success" style={{ flexGrow: correctShare }} />}
        {attempts - correct > 0 && <div className="h-full rounded-full bg-destructive/60" style={{ flexGrow: 1 - correctShare }} />}
      </motion.div>
    </div>
  );
}

export function MasteryLegend() {
  const t = useTranslations("dashboard");
  return (
    <div className="flex items-center gap-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-success" aria-hidden="true" />
        {t("correct")}
      </span>
      <span className="flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-destructive/60" aria-hidden="true" />
        {t("incorrect")}
      </span>
    </div>
  );
}
