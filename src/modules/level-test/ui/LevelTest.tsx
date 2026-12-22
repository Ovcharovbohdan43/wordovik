"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api-client";
import { GAP } from "../items";
import { studyLevel, tensesForLevel, type CefrLevel } from "../levels";
import type { LevelResult, LevelTestState } from "../types";
import { answerLevelQuestion, startLevelTest } from "./api";
import { LevelFox } from "./LevelFox";

export function LevelTest({ current }: { current: CefrLevel | null }) {
  const t = useTranslations("level");
  const tErr = useTranslations("errors");
  const router = useRouter();
  const [test, setTest] = useState<LevelTestState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  async function run(fn: () => Promise<LevelTestState>) {
    setBusy(true);
    setError(null);
    try {
      const next = await fn();
      setTest(next);
      // Pages kept by the router still show the old level.
      if (next.result) router.refresh();
    } catch (err) {
      const code = err instanceof ApiError && tErr.has(err.code) ? err.code : "unknown";
      setError({ code, message: tErr(code) });
    } finally {
      setBusy(false);
    }
  }
  const start = () => run(startLevelTest);
  const answer = (value: string | null) => {
    if (test && !busy) void run(() => answerLevelQuestion(test.id, test.answered, value));
  };

  // The buttons are replaced by the next question: keep the keyboard and the screen reader in place.
  useEffect(() => {
    if (test) titleRef.current?.focus();
  }, [test]);

  const notice = error && <ErrorNotice {...error} className="mb-4" />;

  if (!test) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="flex flex-col items-center gap-6 sm:flex-row">
          {current ? <LevelFox level={current} className="h-44" priority /> : <LevelFox set="test" level="A2" className="h-48" priority />}
          <div className="min-w-0 flex-1">
            {notice}
            {current && (
              <div className="mb-4" data-testid="current-level">
                <p className="text-sm text-muted-foreground">{t("yours")}</p>
                <p className="text-2xl font-extrabold">
                  {current}, {t(`names.${current}`)}
                </p>
                <p className="mt-1 text-muted-foreground">{t(`texts.${current}`)}</p>
              </div>
            )}
            <ul className="list-disc space-y-1.5 pl-5">
              <li>{t("ruleLength")}</li>
              <li>{t("ruleAdapts")}</li>
              <li>{t("ruleHonest")}</li>
            </ul>
            <Button size="lg" variant={current ? "outline" : "default"} className="mt-5 rounded-full px-8" onClick={start} disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {t(current ? "again" : "begin")}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (test.result) return <Result result={test.result} total={test.total} titleRef={titleRef} busy={busy} onAgain={start} notice={notice} />;

  const q = test.question!;
  const [before, after] = q.text.split(GAP);
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm font-semibold tabular-nums">{t("progress", { n: test.answered + 1, total: test.total })}</span>
        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
          <div className="h-full rounded-full bg-primary transition-[width] duration-300" style={{ width: `${(test.answered / test.total) * 100}%` }} />
        </div>
      </div>
      {notice}
      <Card className="rounded-3xl">
        <CardContent className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8">
          <LevelFox set="test" level={q.level} className="mx-auto h-28 sm:h-56" priority />
          <div className="min-w-0" data-testid="level-question">
            <p className="text-sm font-medium text-muted-foreground">{t("ask")}</p>
            <h2 ref={titleRef} tabIndex={-1} lang="en" className="mb-4 mt-1 text-xl font-bold outline-none sm:text-2xl">
              {before}
              <span aria-hidden="true" className="mx-0.5 inline-block w-14 border-b-2 border-primary" />
              <span lang={undefined} className="sr-only">{t("gap")}</span>
              {after}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {q.options.map((o) => (
                <button
                  key={o}
                  type="button"
                  lang="en"
                  disabled={busy}
                  onClick={() => answer(o)}
                  className="rounded-2xl border bg-background px-4 py-3 text-left font-medium transition-colors enabled:hover:border-primary"
                >
                  {o}
                </button>
              ))}
            </div>
            <Button variant="ghost" className="mt-3 rounded-full" disabled={busy} onClick={() => answer(null)}>
              {t("dontKnow")}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function Result({
  result,
  total,
  titleRef,
  busy,
  onAgain,
  notice,
}: {
  result: LevelResult;
  total: number;
  titleRef: React.RefObject<HTMLHeadingElement | null>;
  busy: boolean;
  onAgain: () => void;
  notice: React.ReactNode;
}) {
  const t = useTranslations("level");
  const { level } = result;
  return (
    <div className="flex flex-col gap-6">
      {notice}
      <Card className="rounded-3xl">
        <CardContent className="flex flex-col items-center gap-3 py-4 text-center" data-testid="level-result">
          <LevelFox level={level} className="h-56" priority />
          <h2 ref={titleRef} tabIndex={-1} className="text-3xl font-extrabold outline-none">
            {t("result", { level })}
          </h2>
          <p className="text-lg font-semibold">{t(`names.${level}`)}</p>
          <p className="max-w-md text-muted-foreground">{t(`texts.${level}`)}</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {t("score", { right: result.right, total })} {t("applied", { level: studyLevel(level) })}
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <Button asChild size="lg" className="rounded-full px-6">
              <Link href={`/train?tenses=${tensesForLevel(level).join(",")}`}>{t("train")}</Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-6">
              <Link href="/dashboard">{t("home")}</Link>
            </Button>
            <Button size="lg" variant="ghost" className="rounded-full" disabled={busy} onClick={onAgain}>
              <RotateCcw /> {t("again")}
            </Button>
          </div>
          <p className="max-w-md text-xs text-muted-foreground">{t("disclaimer")}</p>
        </CardContent>
      </Card>
      {result.mistakes.length > 0 && (
        <section>
          <h3 className="mb-3 text-lg font-bold">{t("mistakes")}</h3>
          <ul lang="en" className="grid gap-2">
            {result.mistakes.map((m) => {
              const [before, after] = m.text.split(GAP);
              return (
                <li key={m.text} className="rounded-2xl border bg-card px-4 py-3">
                  {before}
                  <strong className="text-success">{m.answer}</strong>
                  {after}
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
