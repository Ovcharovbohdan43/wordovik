"use client";

import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { SKILLS } from "../skills";
import type { LevelResult, LevelTestState } from "../types";
import { answerLevelQuestion, startLevelTest } from "./api";
import { answerGuestQuestion, lastGuestResult, startGuestTest } from "./guest-run";
import { LevelFox } from "./LevelFox";
import { ResultView } from "./ResultView";
import { TaskCard } from "./TaskCard";

/** `length`: planned number of tasks. `last`: result of the latest finished test, shown with its mistakes until a new one is started. `guest`: no account, the run is kept in the browser. */
export function LevelTest({ length, last, guest = false }: { length: number; last: LevelResult | null; guest?: boolean }) {
  const t = useTranslations("level");
  const tErr = useTranslations("errors");
  const router = useRouter();
  const [test, setTest] = useState<LevelTestState | null>(null);
  const [plays, setPlays] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);

  /** What a guest got on an earlier visit; only the browser knows it. */
  const [earlier, setEarlier] = useState<LevelResult | null>(null);
  useEffect(() => {
    if (guest) lastGuestResult().then(setEarlier, () => {});
  }, [guest]);

  async function run(fn: () => Promise<LevelTestState>) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await fn();
      setTest(next);
      // Pages kept by the router still show the old level.
      if (next.result && !guest) router.refresh();
    } catch (err) {
      const code = err instanceof ApiError && tErr.has(err.code) ? err.code : "unknown";
      setError({ code, message: tErr(code) });
    } finally {
      setBusy(false);
    }
  }
  const start = () => {
    setPlays({});
    return run(guest ? startGuestTest : startLevelTest);
  };
  const notice = error && <ErrorNotice {...error} className="mb-4" />;

  const result = test ? test.result : (last ?? earlier);
  if (result)
    return (
      <>
        {notice}
        <ResultView result={result} fresh={!!test} guest={guest} busy={busy} onAgain={start} />
      </>
    );

  if (!test?.task) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="flex flex-col items-center gap-6 sm:flex-row">
          <LevelFox set="test" level="A2" className="h-48" priority />
          <div className="min-w-0 flex-1">
            {notice}
            <ul className="list-disc space-y-1.5 pl-5">
              <li>{t("ruleLength", { total: length })}</li>
              <li>{t("ruleAdapts")}</li>
              <li>{t("ruleHonest")}</li>
              <li>{t("ruleListening")}</li>
              <li>{t("ruleResume")}</li>
            </ul>
            <Button size="lg" className="mt-5 rounded-full px-8" onClick={start} disabled={busy}>
              {t("begin")} <ArrowRight aria-hidden="true" />
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const { task } = test;
  const send = (answer: string | null, skip?: boolean) => run(() => (guest ? answerGuestQuestion(test.answered, answer, skip) : answerLevelQuestion(test.id, test.answered, answer, skip)));
  return (
    <div>
      <ol className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-sm" aria-label={t("sections")}>
        {SKILLS.map((s) => {
          const current = !task.extra && s === task.skill;
          return (
            <li key={s} aria-current={current ? "step" : undefined} className={cn(current ? "font-bold" : "text-muted-foreground")}>
              {t(`skills.${s}`)}
            </li>
          );
        })}
        {task.extra && (
          <li aria-current="step" className="font-bold">
            {t("extra")}
          </li>
        )}
      </ol>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm font-semibold tabular-nums">{t("progress", { n: test.answered + 1, total: test.total })}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(test.answered / test.total) * 100}%` }} />
        </div>
      </div>
      {notice}
      <TaskCard
        key={test.answered}
        task={task}
        busy={busy}
        plays={plays}
        onPlay={(src) => setPlays((p) => ({ ...p, [src]: (p[src] ?? 0) + 1 }))}
        onAnswer={(a) => void send(a)}
        onSkipListening={() => void send(null, true)}
      />
    </div>
  );
}
