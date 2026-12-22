"use client";

import { useEffect, useRef, useState } from "react";
import { CircleCheck, CircleX, Loader2, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Mascot } from "@/components/Mascot";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { ApiError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { GrammarPageId } from "@/modules/grammar/catalog";
import { getTense, isTenseId } from "@/modules/tenses/tenses";
import type { AnswerResult, PublicQuestion, TestState } from "../types";
import { answerTopicQuestion, startTopicTest } from "./api";

export function TopicTest({ topic }: { topic: GrammarPageId }) {
  const t = useTranslations("reference.test");
  const tErr = useTranslations("errors");
  const locale = useLocale() as Locale;
  const [test, setTest] = useState<TestState | null>(null);
  const [results, setResults] = useState<boolean[]>([]);
  const [verdict, setVerdict] = useState<AnswerResult | null>(null);
  const [given, setGiven] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const [outcome, setOutcome] = useState<boolean | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      const code = err instanceof ApiError && tErr.has(err.code) ? err.code : "unknown";
      setError({ code, message: tErr(code) });
    } finally {
      setBusy(false);
    }
  }

  const start = () =>
    run(async () => {
      const state = await startTopicTest(topic, locale);
      setTest(state);
      setResults(state.results);
      setVerdict(null);
      setOutcome(null);
    });

  const submit = (answer: string) => {
    if (!test || verdict || busy) return;
    setGiven(answer);
    void run(async () => {
      const res = await answerTopicQuestion(test.id, results.length, answer);
      setVerdict(res);
      setResults((r) => [...r, res.correct]);
    });
  };

  function next() {
    if (verdict?.finished) setOutcome(verdict.passed);
    setVerdict(null);
  }

  // Enter goes on after an answer: the whole test works from the keyboard.
  useEffect(() => {
    if (verdict) nextRef.current?.focus();
  }, [verdict]);

  const right = results.filter(Boolean).length;

  if (!test) {
    return (
      <Card className="rounded-3xl">
        <CardContent className="flex flex-col gap-4">
          {error && <ErrorNotice {...error} />}
          <ul className="list-disc space-y-1.5 pl-5">
            <li>{t("ruleLength")}</li>
            <li>{t("rulePass")}</li>
            <li>{t("ruleRetry")}</li>
          </ul>
          <Button size="lg" className="w-fit rounded-full px-8" onClick={start} disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            {t("begin")}
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (outcome !== null) {
    return (
      <Card className={cn("rounded-3xl", outcome && "border-success ring-1 ring-success")}>
        <CardContent className="flex flex-col items-center gap-4 py-4 text-center" role="status" data-testid="test-outcome">
          <Mascot state={outcome ? "success" : "confused"} className="h-40" />
          <h2 className="text-2xl font-extrabold">{t(outcome ? "passedTitle" : "failedTitle")}</h2>
          <p className="text-muted-foreground">{t("score", { right, total: test.questions.length, needed: test.needed })}</p>
          {!outcome && <p className="max-w-md text-sm text-muted-foreground">{t("failedText")}</p>}
          <div className="flex flex-wrap justify-center gap-3">
            {!outcome && (
              <Button size="lg" className="rounded-full px-6" onClick={start} disabled={busy}>
                <RotateCcw /> {t("retry")}
              </Button>
            )}
            <Button asChild size="lg" variant={outcome ? "default" : "outline"} className="rounded-full px-6">
              <Link href={outcome ? "/reference" : `/reference/${topic}`}>{t(outcome ? "toList" : "reread")}</Link>
            </Button>
            {isTenseId(topic) && (
              <Button asChild size="lg" variant="outline" className="rounded-full px-6">
                <Link href={`/train?tenses=${topic}`}>{t("train")}</Link>
              </Button>
            )}
          </div>
          {error && <ErrorNotice {...error} />}
        </CardContent>
      </Card>
    );
  }

  const index = verdict ? results.length - 1 : results.length;
  const question = test.questions[index]!;
  return (
    <div>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-sm font-semibold tabular-nums">{t("progress", { n: index + 1, total: test.questions.length })}</span>
        <ol className="flex flex-1 gap-1" aria-label={t("results")}>
          {test.questions.map((_, i) => (
            <li key={i} className={cn("h-2 flex-1 rounded-full", results[i] === undefined ? "bg-muted" : results[i] ? "bg-success" : "bg-destructive/70")}>
              {results[i] !== undefined && <span className="sr-only">{t(results[i] ? "right" : "wrong")}</span>}
            </li>
          ))}
        </ol>
      </div>
      {error && <ErrorNotice {...error} className="mb-4" />}
      <Card className="rounded-3xl">
        <CardContent>
          {question.kind === "build" ? (
            <Build key={index} question={question} locked={verdict !== null} busy={busy} onSubmit={submit} />
          ) : (
            <Choice key={index} question={question} verdict={verdict} given={given} busy={busy} onPick={submit} />
          )}
          {verdict && (
            <div className="mt-5 border-t pt-4" data-testid="test-verdict">
              <div role="status">
                <p className={cn("flex items-center gap-2 text-lg font-bold", verdict.correct ? "text-success" : "text-destructive")}>
                  {verdict.correct ? <CircleCheck className="size-5" aria-hidden="true" /> : <CircleX className="size-5" aria-hidden="true" />}
                  {t(verdict.correct ? "right" : "wrong")}
                </p>
                {verdict.correction ? (
                  <p className="mt-2">
                    {t("correction")}{" "}
                    <span lang="en" className="font-semibold">{verdict.correction}</span>
                  </p>
                ) : (
                  !verdict.correct && (
                    <p className="mt-2">
                      {t("rightAnswer")}{" "}
                      <span lang="en" className="font-semibold">{verdict.rightAnswer}</span>
                    </p>
                  )
                )}
                {verdict.explanation && <p className="mt-1 text-sm text-muted-foreground">{verdict.explanation.replaceAll("**", "")}</p>}
              </div>
              <Button ref={nextRef} size="lg" className="mt-4 rounded-full px-8" onClick={next}>
                {t(verdict.finished ? "finish" : "next")}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Choice({
  question,
  verdict,
  given,
  busy,
  onPick,
}: {
  question: Exclude<PublicQuestion, { kind: "build" }>;
  verdict: AnswerResult | null;
  given: string;
  busy: boolean;
  onPick: (answer: string) => void;
}) {
  const t = useTranslations("reference.test");
  const title = question.kind === "tense" ? t("askTense", { tense: getTense(question.tenseId).name }) : t(question.kind === "correct" ? "askCorrect" : "askMistake");
  return (
    <div role="group" aria-label={title}>
      <h2 className="mb-4 text-xl font-bold">{title}</h2>
      <div className="grid gap-2.5">
        {question.options.map((o) => (
          <button
            key={o}
            type="button"
            lang="en"
            disabled={busy || verdict !== null}
            onClick={() => onPick(o)}
            className={cn(
              "rounded-2xl border bg-background px-4 py-3 text-left font-medium transition-colors enabled:hover:border-primary",
              verdict && o === verdict.rightAnswer && "border-success ring-1 ring-success",
              verdict && !verdict.correct && o === given && "border-destructive ring-1 ring-destructive",
            )}
          >
            {o}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Word tiles: a tap moves a word into the sentence, another tap returns it. */
function Build({ question, locked, busy, onSubmit }: { question: Extract<PublicQuestion, { kind: "build" }>; locked: boolean; busy: boolean; onSubmit: (answer: string) => void }) {
  const t = useTranslations("reference.test");
  const [used, setUsed] = useState<number[]>([]);
  const tile = "rounded-xl border bg-background px-3.5 py-2 font-medium transition-colors enabled:hover:border-primary disabled:opacity-100";
  return (
    <div role="group" aria-label={t("askBuild")}>
      <p className="text-sm font-medium text-muted-foreground">{t("askBuild")}</p>
      <h2 className="mb-4 mt-1 text-xl font-bold">{question.prompt}</h2>
      <div lang="en" aria-label={t("yourSentence")} role="group" data-testid="built" className="flex min-h-15 flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed p-2.5">
        {used.map((i) => (
          <button key={i} type="button" className={tile} disabled={locked || busy} onClick={() => setUsed((u) => u.filter((x) => x !== i))}>
            {question.tiles[i]}
          </button>
        ))}
        {!used.length && <span lang={undefined} className="px-2 text-sm text-muted-foreground">{t("tapWords")}</span>}
      </div>
      {!locked && (
        <>
          <div lang="en" role="group" aria-label={t("words")} data-testid="tiles" className="mt-4 flex flex-wrap gap-2">
            {question.tiles.map((w, i) =>
              used.includes(i) ? null : (
                <button key={i} type="button" className={tile} disabled={busy} onClick={() => setUsed((u) => [...u, i])}>
                  {w}
                </button>
              ),
            )}
          </div>
          <Button size="lg" className="mt-5 rounded-full px-8" disabled={busy || !used.length} onClick={() => onSubmit(used.map((i) => question.tiles[i]).join(" "))}>
            {busy && <Loader2 className="animate-spin" />}
            {t("check")}
          </Button>
          <p className="mt-2 text-xs text-muted-foreground">{t("extraWords")}</p>
        </>
      )}
    </div>
  );
}
