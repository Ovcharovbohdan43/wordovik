"use client";

import { useEffect, useRef } from "react";
import { ArrowRight } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { CEFR_LEVELS, studyLevel, tensesForLevel } from "../levels";
import type { LevelResult } from "../types";
import { wantGuestResult } from "./guest-run";
import { LevelFox } from "./LevelFox";
import { Review } from "./Review";
import { SaveResult } from "./SaveResult";

const TOP = CEFR_LEVELS.length;
/** Part of the level after which the next one is close. */
const NEARLY = 0.65;
/** No test is ever completely sure. */
const MOST_SURE = 0.99;

/** `fresh`: the test has just ended, so the heading takes the focus. `guest`: invited to sign up instead of training. */
export function ResultView({ result, fresh, guest, busy, onAgain }: { result: LevelResult; fresh: boolean; guest: boolean; busy: boolean; onAgain: () => void }) {
  const t = useTranslations("level");
  const format = useFormatter();
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (fresh) titleRef.current?.focus();
  }, [fresh]);

  const { level, position } = result;
  const next = CEFR_LEVELS[CEFR_LEVELS.indexOf(level) + 1];
  const tested = result.skills.filter((s) => s.position !== null);
  return (
    <div className="flex flex-col gap-6">
      <Card className="rounded-3xl">
        <CardContent className="flex flex-col items-center gap-3 py-4 text-center" data-testid="level-result">
          <LevelFox level={level} className="h-48" priority />
          <h2 ref={titleRef} tabIndex={-1} className="text-3xl font-extrabold outline-none">
            {t("result", { level })}
          </h2>
          <p className="text-lg font-semibold">
            {t(`names.${level}`)}
            {next && position % 1 > NEARLY && <span className="font-normal text-muted-foreground">, {t("nearly", { level: next })}</span>}
          </p>
          <p className="max-w-md text-muted-foreground">{t(`texts.${level}`)}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {t("confidence", { percent: format.number(Math.min(MOST_SURE, result.confidence), { style: "percent", maximumFractionDigits: 0 }) })} {!guest && t("applied", { level: studyLevel(level) })}
          </p>
          {tested.length === 1 && <p className="max-w-md text-sm font-medium">{t("shortRun")}</p>}
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            {guest ? (
              <Button asChild size="lg" className="rounded-full px-6">
                <Link href="/sign-up" onClick={wantGuestResult}>
                  {t("guest.save")} <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg" className="rounded-full px-6">
                  <Link href={`/train?tenses=${tensesForLevel(level).join(",")}`}>
                    {t("train")} <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-full px-6">
                  <Link href="/dashboard">{t("home")}</Link>
                </Button>
              </>
            )}
            <Button size="lg" variant="ghost" className="rounded-full" disabled={busy} onClick={onAgain}>
              {t("again")}
            </Button>
          </div>
        </CardContent>
      </Card>

      <section aria-labelledby="skills-title" className="rounded-3xl border bg-card p-5 sm:p-6">
        <h3 id="skills-title" className="mb-4 text-lg font-bold">
          {t("bySkill")}
        </h3>
        <ul className="grid gap-4">
          {result.skills.map((s) => (
            <li key={s.skill} data-testid={`skill-${s.skill}`} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3">
              <span className="text-sm font-medium">{t(`skills.${s.skill}`)}</span>
              {s.position === null ? (
                <span className="col-span-2 text-sm text-muted-foreground">{t("notTested")}</span>
              ) : (
                <>
                  <span className="h-2.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
                    <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(3, (s.position / TOP) * 100)}%` }} />
                  </span>
                  <span className="w-7 text-right font-bold tabular-nums">{s.level}</span>
                </>
              )}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-xs text-muted-foreground">{t("disclaimer")}</p>
      </section>

      <Review result={result} />
      {guest && <SaveResult result={result} />}
    </div>
  );
}
