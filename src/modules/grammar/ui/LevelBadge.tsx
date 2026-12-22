import { cn } from "@/lib/utils";
import type { GrammarLevel } from "../catalog";

/** Colour per CEFR band: A (red), B (blue), C (green). */
const TONE: Record<GrammarLevel, string> = {
  A1: "bg-primary/15 text-[#8f1f26] dark:text-primary",
  A2: "bg-primary/15 text-[#8f1f26] dark:text-primary",
  B1: "bg-brand-blue/15 text-[#084a7a] dark:text-sky-300",
  B2: "bg-brand-blue/15 text-[#084a7a] dark:text-sky-300",
  C1: "bg-success/15 text-[#00522a] dark:text-success",
  C2: "bg-success/15 text-[#00522a] dark:text-success",
};

export function LevelBadge({ level, className }: { level: GrammarLevel; className?: string }) {
  return <span className={cn("inline-flex rounded-full px-2.5 py-0.5 text-xs font-extrabold tracking-wide", TONE[level], className)}>{level}</span>;
}
