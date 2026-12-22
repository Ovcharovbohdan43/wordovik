"use client";

import { useFormatter, useTranslations } from "next-intl";
import { barWidth } from "@/lib/bar-width";
import { cn } from "@/lib/utils";
import type { WordLevel } from "@/modules/words/levels";
import type { LevelCoverage, MemoryStrength } from "../types";

const BUCKETS = ["fresh", "growing", "strong", "lasting"] as const;
/** Ordinal, one hue: stronger memory, deeper blue. The lightest step still clears the track. */
const SHADES: Record<(typeof BUCKETS)[number], string> = {
  fresh: "color-mix(in oklab, var(--chart-2) 35%, var(--card))",
  growing: "color-mix(in oklab, var(--chart-2) 58%, var(--card))",
  strong: "color-mix(in oklab, var(--chart-2) 80%, var(--card))",
  lasting: "var(--chart-2)",
};

export function WordMemory({ memory, levels, current }: { memory: MemoryStrength; levels: LevelCoverage[]; current: WordLevel | null }) {
  const t = useTranslations("progress.words");
  const format = useFormatter();
  const total = BUCKETS.reduce((a, b) => a + memory[b], 0);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <h3 className="text-sm font-semibold">{t("memoryTitle")}</h3>
        <p className="mb-4 text-sm text-muted-foreground">{t("memoryText")}</p>
        {total === 0 ? (
          <p className="rounded-2xl border border-dashed p-6 text-center text-sm text-muted-foreground">{t("empty")}</p>
        ) : (
          <>
            <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
              {BUCKETS.filter((b) => memory[b] > 0).map((b) => (
                <div key={b} className="h-full first:rounded-l-full last:rounded-r-full" style={{ flexGrow: memory[b], background: SHADES[b] }} />
              ))}
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3" data-testid="memory">
              {BUCKETS.map((b) => (
                <div key={b} className="flex gap-2.5">
                  <span className="mt-1 size-3 shrink-0 rounded-[3px]" style={{ background: SHADES[b] }} aria-hidden="true" />
                  <div>
                    <dt className="text-sm font-medium">{t(`buckets.${b}.name`)}</dt>
                    <dd className="text-xs text-muted-foreground">
                      <span className="text-base font-extrabold tabular-nums text-foreground">{format.number(memory[b])}</span>{" "}
                      {t(`buckets.${b}.text`)}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
          </>
        )}
      </div>

      <div>
        <h3 className="text-sm font-semibold">{t("levelsTitle")}</h3>
        <p className="mb-4 text-sm text-muted-foreground">{t("levelsText")}</p>
        <ul className="flex flex-col gap-3" data-testid="levels">
          {levels.map((l) => {
            const seen = barWidth(l.seen, l.total);
            const learned = barWidth(l.learned, l.total);
            return (
              <li key={l.level} className="grid grid-cols-[2.5rem_1fr] items-center gap-3">
                <span className={cn("text-sm font-bold", l.level === current ? "text-primary" : "text-muted-foreground")}>{l.level}</span>
                <div>
                  <div className="relative h-2.5 overflow-hidden rounded-full bg-muted">
                    <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${seen}%`, background: SHADES.fresh }} />
                    <div className="absolute inset-y-0 left-0 rounded-full bg-chart-2" style={{ width: `${learned}%` }} />
                  </div>
                  <div className="mt-1 text-xs text-muted-foreground">
                    {t("levelLine", { learned: format.number(l.learned), seen: format.number(l.seen), total: format.number(l.total) })}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
        <div className="mt-3 flex gap-4 text-xs text-muted-foreground" aria-hidden="true">
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px] bg-chart-2" /> {t("legendLearned")}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="size-3 rounded-[3px]" style={{ background: SHADES.fresh }} /> {t("legendSeen")}
          </span>
        </div>
      </div>
    </div>
  );
}
