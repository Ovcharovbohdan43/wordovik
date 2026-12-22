"use client";

import { useEffect, useEffectEvent, useState, type FormEvent } from "react";
import { ArrowRight, CircleCheck, CircleX, Flame, Keyboard, Loader2, Plus, RotateCcw, Sprout, TrendingUp } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api-client";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { checkTyped, type TypedVerdict } from "../answer";
import type { SessionItem, WordSessionData } from "../types";
import { fetchWordSession, submitWordReview } from "./api";
import { pronounce } from "./speech";
import { ReportMistake } from "./ReportMistake";
import { AudioCredit, WordHeader } from "./WordHeader";

type Quiz = Extract<SessionItem, { kind: "quiz" }>;

interface Stats {
  firstTry: number;
  quizzes: number;
  combo: number;
  best: number;
}

export function WordSession({
  onFinish,
  more = false,
  onMore,
}: {
  onFinish: () => void;
  /** Extra batch of new words beyond the daily norm. */
  more?: boolean;
  /** Offered on the summary when the learner may keep going. */
  onMore?: () => void;
}) {
  const t = useTranslations("words");
  const tErr = useTranslations("errors");
  const locale = useLocale() as Locale;
  const [data, setData] = useState<WordSessionData | null>(null);
  const [queue, setQueue] = useState<SessionItem[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [verdict, setVerdict] = useState<TypedVerdict | null>(null);
  const [stats, setStats] = useState<Stats>({ firstTry: 0, quizzes: 0, combo: 0, best: 0 });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchWordSession(locale, more)
      .then((d) => {
        if (cancelled) return;
        setData(d);
        setQueue(d.items);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const code = err instanceof ApiError ? err.code : "unknown";
        setError(tErr.has(code) ? tErr(code) : tErr("unknown"));
      });
    return () => {
      cancelled = true;
    };
  }, [locale, more, tErr]);

  const item = queue[index];
  const word = item && data ? data.words[item.wordId] : undefined;
  const done = data !== null && index >= queue.length;
  /** Items past the planned list are second chances for missed words: practice, not scored. */
  const isRetry = data !== null && index >= data.items.length;

  // Hear every new word and every English prompt as it appears.
  useEffect(() => {
    if (!item || !word) return;
    if (item.kind === "intro" || (item.kind === "quiz" && item.direction === "forward")) pronounce(word.lemma, word.audioUrl);
  }, [item, word]);

  const answered = picked !== null || verdict !== null;

  function next() {
    setPicked(null);
    setVerdict(null);
    setIndex((i) => i + 1);
  }

  function choose(option: number) {
    if (!item || item.kind !== "quiz" || picked !== null || !word) return;
    setPicked(option);
    if (item.direction === "reverse") pronounce(word.lemma, word.audioUrl);
    score(option === item.answer, item.direction);
  }

  function submitTyped(text: string) {
    if (!item || item.kind !== "typed" || verdict !== null || !word) return;
    const result = checkTyped(text, word.lemma);
    setVerdict(result);
    pronounce(word.lemma, word.audioUrl);
    score(result !== "wrong", "typed");
  }

  function score(correct: boolean, direction: "forward" | "reverse" | "typed") {
    if (!item) return;
    // Only the first answer to a word counts for spaced repetition; a retry is practice.
    if (!isRetry) {
      void submitWordReview(item.wordId, correct, direction).catch(() => {});
      setStats((s) => {
        const combo = correct ? s.combo + 1 : 0;
        return { firstTry: s.firstTry + (correct ? 1 : 0), quizzes: s.quizzes + 1, combo, best: Math.max(s.best, combo) };
      });
      if (!correct) setQueue((q) => [...q, item]);
    } else if (correct) {
      setStats((s) => ({ ...s, combo: s.combo + 1, best: Math.max(s.best, s.combo + 1) }));
    } else {
      setStats((s) => ({ ...s, combo: 0 }));
    }
  }

  const onKey = useEffectEvent((e: KeyboardEvent) => {
    if (!item || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (item.kind === "quiz" && picked === null && /^[1-4]$/.test(e.key)) {
      const option = Number(e.key) - 1;
      if (option < item.options.length) choose(option);
      return;
    }
    if (e.key === "Enter" && (item.kind === "intro" || answered)) {
      if (e.target instanceof Element && e.target.closest("a, button, input, textarea")) return;
      e.preventDefault();
      next();
    }
  });
  useEffect(() => {
    const handler = (e: KeyboardEvent) => onKey(e);
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  if (error) {
    return (
      <div className="mx-auto max-w-xl">
        <Alert variant="destructive" role="alert">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" className="mt-4 rounded-full" onClick={onFinish}>
          {t("backToWords")}
        </Button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-muted-foreground" role="status">
        <Loader2 className="size-8 animate-spin text-primary" />
        {t("loading")}
      </div>
    );
  }

  if (done) return <Summary stats={stats} newCount={data.newCount} onFinish={onFinish} onMore={onMore} />;

  return (
    <div className="mx-auto max-w-2xl">
      {data.levelUp && index === 0 && (
        <Alert className="mb-4 rounded-2xl" data-testid="level-up">
          <TrendingUp aria-hidden="true" />
          <AlertDescription>{t("levelUpNotice", { level: data.levelUp })}</AlertDescription>
        </Alert>
      )}
      <div className="mb-4 flex items-center gap-4">
        <div
          className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={queue.length}
          aria-valuenow={index}
          aria-label={t("progress", { done: index, total: queue.length })}
        >
          <motion.div className="h-full rounded-full bg-primary" animate={{ width: `${(index / queue.length) * 100}%` }} />
        </div>
        <span className="text-sm tabular-nums text-muted-foreground">{t("progress", { done: index, total: queue.length })}</span>
        <span className="flex items-center gap-1 text-sm font-semibold" aria-label={`${t("combo")}: ${stats.combo}`}>
          <Flame className={cn("size-4", stats.combo > 0 ? "text-brand" : "text-muted-foreground")} aria-hidden="true" />
          <motion.span key={stats.combo} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="tabular-nums">
            {stats.combo}
          </motion.span>
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={index}
          initial={{ opacity: 0, x: 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -40 }}
          transition={{ type: "spring", stiffness: 320, damping: 32 }}
        >
          {item && word && item.kind === "intro" && <IntroCard word={word} onNext={next} />}
          {item && word && item.kind === "quiz" && (
            <QuizCard quiz={item} word={word} picked={picked} onChoose={choose} onNext={next} retry={isRetry} />
          )}
          {item && word && item.kind === "typed" && (
            <TypedCard word={word} verdict={verdict} onSubmit={submitTyped} onNext={next} retry={isRetry} />
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function IntroCard({ word, onNext }: { word: WordSessionData["words"][string]; onNext: () => void }) {
  const t = useTranslations("words");
  return (
    <Card className="rounded-3xl" data-testid="word-intro">
      <CardContent className="flex flex-col items-center gap-6 py-4">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 text-xs font-bold text-accent-foreground">
          <Sprout className="size-3.5" aria-hidden="true" /> {t("newWord")}
        </span>
        <WordHeader word={word} />
        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="text-center text-2xl font-bold text-primary"
          data-testid="word-translation"
        >
          {word.translations.join(", ")}
        </motion.p>
        <Example word={word} />
        <Button size="lg" className="group rounded-full px-8" onClick={onNext} autoFocus>
          {t("gotIt")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
        </Button>
        <AudioCredit word={word} />
        <ReportMistake wordId={word.id} />
      </CardContent>
    </Card>
  );
}

function QuizCard({
  quiz,
  word,
  picked,
  retry,
  onChoose,
  onNext,
}: {
  quiz: Quiz;
  word: WordSessionData["words"][string];
  picked: number | null;
  retry: boolean;
  onChoose: (i: number) => void;
  onNext: () => void;
}) {
  const t = useTranslations("words");
  const answered = picked !== null;
  const correct = picked === quiz.answer;
  return (
    <motion.div
      animate={answered ? (correct ? { scale: [1, 1.02, 1] } : { x: [0, -10, 10, -6, 6, 0] }) : {}}
      transition={{ duration: 0.4 }}
    >
      <Card
        className={cn(
          "rounded-3xl transition-colors",
          answered && (correct ? "border-success/60" : "border-destructive/40"),
        )}
        data-testid="word-quiz"
      >
        <CardContent className="flex flex-col items-center gap-6 py-4">
          <p className="text-sm font-medium text-muted-foreground">
            {quiz.direction === "forward" ? t("chooseTranslation") : t("chooseWord")}
          </p>
          {quiz.direction === "forward" || answered ? (
            <WordHeader word={word} size={quiz.direction === "forward" ? "lg" : "md"} />
          ) : null}
          {quiz.direction === "reverse" && (
            <p className="text-center text-3xl font-extrabold" data-testid="word-prompt">
              {word.translations.join(", ")}
            </p>
          )}

          <div className="grid w-full gap-3 sm:grid-cols-2">
            {quiz.options.map((option, i) => {
              const isAnswer = i === quiz.answer;
              const isPicked = i === picked;
              return (
                <motion.button
                  key={option}
                  type="button"
                  disabled={answered}
                  onClick={() => onChoose(i)}
                  whileHover={answered ? undefined : { y: -2 }}
                  whileTap={answered ? undefined : { scale: 0.97 }}
                  lang={quiz.direction === "reverse" ? "en" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border-2 bg-card px-4 py-3.5 text-left text-base font-semibold transition-colors",
                    !answered && "hover:border-primary/50 hover:bg-accent/40",
                    answered && isAnswer && "border-success bg-success-soft text-success",
                    answered && isPicked && !isAnswer && "border-destructive bg-destructive/10 text-destructive",
                    answered && !isAnswer && !isPicked && "opacity-50",
                  )}
                >
                  <kbd className="flex size-6 shrink-0 items-center justify-center rounded-md border bg-muted font-sans text-xs text-muted-foreground">
                    {i + 1}
                  </kbd>
                  <span className="flex-1">{option}</span>
                  {answered && isAnswer && <CircleCheck className="size-5" aria-hidden="true" />}
                  {answered && isPicked && !isAnswer && <CircleX className="size-5" aria-hidden="true" />}
                </motion.button>
              );
            })}
          </div>

          {answered ? (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex w-full flex-col items-center gap-4">
              <p className={cn("text-lg font-bold", correct ? "text-success" : "text-destructive")} role="status">
                {correct ? t("correct") : `${t("wrong")}. ${t("rightAnswer", { answer: quiz.options[quiz.answer]! })}`}
              </p>
              {!correct && !retry && <p className="text-sm text-muted-foreground">{t("retryNote")}</p>}
              <Example word={word} />
              <Button size="lg" className="group rounded-full px-8" onClick={onNext} autoFocus>
                {t("next")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Button>
              <AudioCredit word={word} />
              <ReportMistake wordId={word.id} />
            </motion.div>
          ) : (
            <p className="hidden text-xs text-muted-foreground sm:block">{t("keysHint")}</p>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function TypedCard({
  word,
  verdict,
  retry,
  onSubmit,
  onNext,
}: {
  word: WordSessionData["words"][string];
  verdict: TypedVerdict | null;
  retry: boolean;
  onSubmit: (text: string) => void;
  onNext: () => void;
}) {
  const t = useTranslations("words");
  const [text, setText] = useState("");
  const answered = verdict !== null;
  const correct = verdict === "correct" || verdict === "typo";

  function submit(e: FormEvent) {
    e.preventDefault();
    if (text.trim()) onSubmit(text);
  }

  return (
    <motion.div animate={answered && !correct ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.4 }}>
      <Card
        className={cn("rounded-3xl transition-colors", answered && (correct ? "border-success/60" : "border-destructive/40"))}
        data-testid="word-typed"
      >
        <CardContent className="flex flex-col items-center gap-6 py-4">
          <p className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
            <Keyboard className="size-4" aria-hidden="true" /> {t("typeWord")}
          </p>
          <p className="text-center text-3xl font-extrabold" data-testid="word-prompt">
            {word.translations.join(", ")}
          </p>
          <form onSubmit={submit} className="flex w-full max-w-md gap-2">
            <Input
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={answered}
              autoFocus
              lang="en"
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label={t("typeWord")}
              placeholder={t("typePlaceholder")}
              className="h-12 rounded-2xl text-lg"
            />
            {!answered && (
              <Button type="submit" size="lg" className="h-12 rounded-2xl" disabled={!text.trim()}>
                {t("check")}
              </Button>
            )}
          </form>

          {answered && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="flex w-full flex-col items-center gap-4">
              <WordHeader word={word} />
              <p className={cn("text-lg font-bold", correct ? "text-success" : "text-destructive")} role="status" data-testid="feedback">
                {verdict === "correct" ? t("correct") : verdict === "typo" ? t("almost") : t("wrong")}
              </p>
              {!correct && !retry && <p className="text-sm text-muted-foreground">{t("retryNote")}</p>}
              <Example word={word} />
              <Button size="lg" className="group rounded-full px-8" onClick={onNext} autoFocus>
                {t("next")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Button>
              <AudioCredit word={word} />
              <ReportMistake wordId={word.id} />
            </motion.div>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

function Example({ word }: { word: WordSessionData["words"][string] }) {
  const t = useTranslations("words");
  return (
    <div className="w-full rounded-2xl bg-muted/60 p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">{t("example")}</div>
      <p lang="en" className="mt-1 font-medium">
        {word.example}
      </p>
      <p className="text-sm text-muted-foreground">{word.exampleTranslation}</p>
    </div>
  );
}

function Summary({ stats, newCount, onFinish, onMore }: { stats: Stats; newCount: number; onFinish: () => void; onMore?: () => void }) {
  const t = useTranslations("words");
  const tiles = [
    { label: t("summaryCorrect"), value: `${stats.firstTry} / ${stats.quizzes}` },
    { label: t("summaryNew"), value: String(newCount) },
    { label: t("summaryBest"), value: String(stats.best) },
  ];
  return (
    <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="mx-auto max-w-xl text-center">
      <Card className="rounded-3xl" data-testid="word-summary">
        <CardContent className="flex flex-col items-center gap-6 py-6">
          <motion.div
            initial={{ rotate: -20, scale: 0 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 14 }}
            className="flex size-16 items-center justify-center rounded-full bg-success-soft"
          >
            <CircleCheck className="size-9 text-success" aria-hidden="true" />
          </motion.div>
          <h2 className="text-2xl font-extrabold">{t("summaryTitle")}</h2>
          <dl className="grid w-full grid-cols-3 gap-3">
            {tiles.map((tile) => (
              <div key={tile.label} className="rounded-2xl bg-muted/60 p-3">
                <dt className="text-xs text-muted-foreground">{tile.label}</dt>
                <dd className="mt-1 text-2xl font-extrabold tabular-nums">{tile.value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex flex-wrap justify-center gap-3">
            <Button size="lg" className="rounded-full px-8" onClick={onFinish} autoFocus>
              <RotateCcw /> {t("backToWords")}
            </Button>
            {onMore && (
              <Button size="lg" variant="outline" className="rounded-full px-6" onClick={onMore}>
                <Plus /> {t("learnMore")}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
