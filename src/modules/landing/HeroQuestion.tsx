"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const OPTIONS = ["will rain", "rains", "rained"] as const;
const RIGHT = "rains";

/** One question to answer at once, before any page is opened. */
export function HeroQuestion() {
  const t = useTranslations("landing.hero");
  const [given, setGiven] = useState<string | null>(null);
  return (
    <div data-testid="hero-question" data-verdict={given && (given === RIGHT ? "right" : "wrong")}>
      <p className="text-sm font-medium text-muted-foreground">{t("ask")}</p>
      <p lang="en" className="mt-1 text-xl font-bold sm:text-2xl">
        If it <span className="inline-block min-w-16 border-b-2 border-primary text-center text-primary">{given ? <span className="answer-in inline-block">{RIGHT}</span> : "\u00a0"}</span> tomorrow, we&apos;ll stay at home.
      </p>
      <div lang="en" role="group" aria-label={t("options")} className="mt-4 grid grid-cols-3 gap-2">
        {OPTIONS.map((o) => {
          const right = given !== null && o === RIGHT;
          const wrong = given === o && o !== RIGHT;
          return (
            <button
              key={o}
              type="button"
              disabled={given !== null}
              onClick={() => setGiven(o)}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1 rounded-xl border px-2 font-semibold bg-popover shadow-[0_2px_0_var(--border)] transition-[translate,box-shadow,border-color,color] duration-150 enabled:hover:-translate-y-0.5 enabled:hover:border-primary enabled:hover:shadow-[0_4px_0_var(--border)] enabled:active:translate-y-0.5 enabled:active:shadow-none dark:bg-secondary",
                right && "border-success text-success",
                wrong && "shake border-destructive text-destructive",
              )}
            >
              {right && <Check className="size-4" aria-hidden="true" />}
              {wrong && <X className="size-4" aria-hidden="true" />}
              {o}
            </button>
          );
        })}
      </div>
      {/* The height is kept, so the page does not jump after the answer. */}
      <div role="status" className="mt-5 flex min-h-26 items-center rounded-2xl bg-muted/60 px-4 py-3 text-sm">
        {given ? (
          <div className="answer-in">
            <p className={cn("font-bold", given === RIGHT ? "text-success" : "text-destructive")}>{t(given === RIGHT ? "right" : "wrong")}</p>
            <p className="mt-0.5 text-muted-foreground">{t("why")}</p>
          </div>
        ) : (
          <p className="text-muted-foreground">{t("hint")}</p>
        )}
      </div>
    </div>
  );
}
