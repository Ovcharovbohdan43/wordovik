"use client";

import { CircleCheck, TrendingUp, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { MasteryLevel } from "../mastery";

const STYLE: Record<MasteryLevel, { icon: LucideIcon | null; className: string; key: "levelNew" | "levelLearning" | "levelMastered" }> = {
  new: { icon: null, className: "bg-muted text-muted-foreground", key: "levelNew" },
  learning: { icon: TrendingUp, className: "bg-warning/15 text-foreground", key: "levelLearning" },
  mastered: { icon: CircleCheck, className: "bg-success-soft text-success", key: "levelMastered" },
};

/** State is always named in text; "learning" and "mastered" add an icon. */
export function MasteryBadge({ level }: { level: MasteryLevel }) {
  const t = useTranslations("dashboard");
  const s = STYLE[level];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", s.className)}>
      {s.icon && <s.icon className={cn("size-3.5", level === "learning" && "text-warning")} aria-hidden="true" />}
      {t(s.key)}
    </span>
  );
}
