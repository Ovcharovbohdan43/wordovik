"use client";

import Image from "next/image";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Check, Flame, Lightbulb, Loader2, SkipForward, Target } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Mascot } from "@/components/Mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { getTense, isTenseId, tensesByLearningOrder, type TenseGroup, type TenseId, type TenseMeta } from "@/modules/tenses/tenses";
import type { Fixed, Pattern } from "../learner";
import type { NextExercise } from "../selection";
import type { CheckAttemptOutput } from "../service";
import { ApiError, fetchNextExercise, submitAttempt } from "./api";
import { FeedbackCard } from "./FeedbackCard";
import { FocusPanel, ReasonBadge } from "./Coach";
import type { TrainerState } from "../trainer-state";
import { tenseOptions } from "../tense-quiz";
import { TenseQuiz } from "./TenseQuiz";

const ALL = tensesByLearningOrder();
const GROUPS: TenseGroup[] = ["present", "past", "future"];
const HISTORY_DOTS = 12;
/** Sentences shown lately are not served again right after skipping. */
const REMEMBER_SHOWN = 5;
const SELECTION_KEY = "wordovik:train-tenses";
const MODE_KEY = "wordovik:train-mode";
type Mode = "focus" | "mixed";
const NO_STATE: TrainerState = { totalAnswers: 0, today: [], recentTenses: [] };

function savedSelection(): TenseId[] | null {
  try {
    const raw = window.localStorage.getItem(SELECTION_KEY);
    const ids = raw ? (JSON.parse(raw) as unknown[]).filter((x): x is TenseId => typeof x === "string" && isTenseId(x)) : [];
    return ids.length ? ids : null;
  } catch {
    return null;
  }
}

export function Trainer({
  initialTenses,
  initialState = NO_STATE,
  fromLink = false,
}: {
  initialTenses: TenseId[];
  /** Where the learner stopped: today's results and whether this is the first visit. */
  initialState?: TrainerState;
  /** Tenses came from a ?tenses= link: they win over the remembered selection. */
  fromLink?: boolean;
}) {
  const t = useTranslations("train");
  const tr = useTranslations("reference");
  const tErr = useTranslations("errors");
  const locale = useLocale() as Locale;
  const [selected, setSelected] = useState<TenseId[]>(initialTenses);
  const [exercise, setExercise] = useState<NextExercise | null>(null);
  const [answer, setAnswer] = useState("");
  const [result, setResult] = useState<CheckAttemptOutput | null>(null);
  // Today's results from the server, so leaving and coming back does not reset the session bar.
  const [history, setHistory] = useState<boolean[]>(initialState.today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ code: string; message: string } | null>(null);
  const [empty, setEmpty] = useState(false);
  // The target tense is hidden until asked for: knowing it up front gives the answer away.
  const [hintShown, setHintShown] = useState(false);
  // Mixed mode: the learner names the tense before translating.
  const [mode, setMode] = useState<Mode>("focus");
  const [options, setOptions] = useState<TenseMeta[] | null>(null);
  const [guess, setGuess] = useState<TenseId | null>(null);
  const [guesses, setGuesses] = useState({ right: 0, total: 0 });
  const [coach, setCoach] = useState<{ focus: Pattern[]; fixed: Fixed[] }>({ focus: [], fixed: [] });
  const shown = useRef<string[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const guessing = options !== null && guess === null;

  const correctCount = history.filter(Boolean).length;
  const streak = history.length - 1 - history.lastIndexOf(false);
  const canLoad = !busy && selected.length > 0;

  const returning = initialState.totalAnswers > 0 || history.length > 0;

  // Remembered selection (this device) beats "tenses practised last"; a ?tenses= link beats both.
  const restored = useRef(false);
  useEffect(() => {
    if (!restored.current) {
      restored.current = true;
      const saved = fromLink ? null : savedSelection();
      // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage is only readable after hydration
      if (saved) setSelected(saved);
      // A link to certain tenses means focused practice.
      try {
        if (!fromLink && window.localStorage.getItem(MODE_KEY) === "mixed") setMode("mixed");
      } catch {
        // Private mode: start in the default mode.
      }
      return;
    }
    try {
      window.localStorage.setItem(SELECTION_KEY, JSON.stringify(selected));
    } catch {
      // Private mode: the selection simply is not remembered.
    }
  }, [selected, fromLink]);

  const toggle = (id: TenseId) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  function changeMode(next: Mode) {
    setMode(next);
    // Guessing among one or two tenses is not a choice.
    if (next === "mixed" && selected.length < 3) setSelected(ALL.map((x) => x.id));
    if (next === "focus") setOptions(null);
    try {
      window.localStorage.setItem(MODE_KEY, next);
    } catch {
      // Private mode: the mode simply is not remembered.
    }
  }

  function pickTense(id: TenseId) {
    if (!exercise || guess) return;
    setGuess(id);
    setGuesses((g) => ({ right: g.right + (id === exercise.tenseId ? 1 : 0), total: g.total + 1 }));
  }

  async function run<T>(fn: () => Promise<T>): Promise<T | undefined> {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (err) {
      const code = err instanceof ApiError ? err.code : "unknown";
      setError(tErr.has(code) ? { code, message: tErr(code) } : { code: "unknown", message: tErr("unknown") });
    } finally {
      setBusy(false);
    }
  }

  async function loadNext() {
    const data = await run(() => fetchNextExercise(selected, locale, shown.current));
    if (!data) return;
    setExercise(data.exercise);
    setCoach({ focus: data.focus, fixed: data.fixed });
    if (data.exercise) shown.current = [...shown.current.filter((id) => id !== data.exercise!.id), data.exercise.id].slice(-REMEMBER_SHOWN);
    setEmpty(!data.exercise);
    setAnswer("");
    setResult(null);
    setHintShown(false);
    setGuess(null);
    setOptions(mode === "mixed" && data.exercise && isTenseId(data.exercise.tenseId) ? tenseOptions(data.exercise.tenseId) : null);
  }

  async function check(e: React.FormEvent) {
    e.preventDefault();
    if (!exercise || !answer.trim() || busy) return;
    const data = await run(() => submitAttempt(exercise.id, answer, locale, { guessedTense: guess ?? undefined, hinted: hintShown || undefined }));
    if (!data) return;
    setResult(data);
    setHistory((h) => [...h, data.feedback.is_correct]);
  }

  // Focus the answer box for every new sentence, so the whole session runs from the keyboard.
  useEffect(() => {
    if (exercise && !result && !guessing) inputRef.current?.focus();
  }, [exercise, result, guessing]);

  // After feedback, Enter moves on to the next sentence.
  const onEnterAfterFeedback = useEffectEvent(() => {
    if (canLoad) void loadNext();
  });
  useEffect(() => {
    if (!result) return;
    const onKey = (e: KeyboardEvent) => {
      const onControl = e.target instanceof Element && e.target.closest("a, button, input");
      if (e.key !== "Enter" || e.repeat || onControl) return;
      e.preventDefault();
      onEnterAfterFeedback();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result]);

  const ok = result?.feedback.is_correct;

  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <Card className="h-fit rounded-3xl lg:sticky lg:top-24">
        <CardContent>
          <div role="group" aria-label={t("modeLabel")} className="mb-2 grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
            {(["focus", "mixed"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => changeMode(m)}
                className={cn(
                  "whitespace-nowrap rounded-full px-1 py-1.5 text-[13px] font-semibold transition-colors",
                  mode === m ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {t(m === "focus" ? "modeFocus" : "modeMixed")}
              </button>
            ))}
          </div>
          {mode === "mixed" && <p className="mb-2 text-xs text-muted-foreground">{t("modeMixedHint")}</p>}
          <div className="mt-4 flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-bold">{t("chooseTenses")}</h2>
            <div className="flex gap-3 text-xs">
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setSelected(ALL.map((x) => x.id))}>
                {t("selectAll")}
              </button>
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => setSelected([])}>
                {t("selectNone")}
              </button>
            </div>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">{t("chooseHint")}</p>
          <div className="mt-4 flex flex-col gap-4">
            {GROUPS.map((group) => (
              <div key={group}>
                <h3 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {tr(`groups.${group}`)}
                </h3>
                <div className="flex flex-col gap-2">
                  {ALL.filter((x) => x.group === group).map((tense) => (
                    <div className="flex items-center gap-2.5" key={tense.id}>
                      <Checkbox
                        id={`tense-${tense.id}`}
                        checked={selected.includes(tense.id)}
                        onCheckedChange={() => toggle(tense.id)}
                      />
                      <Label htmlFor={`tense-${tense.id}`} className="font-normal">
                        {tense.name}
                      </Label>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <section className="min-w-0">
        <SessionBar answered={history.length} correct={correctCount} streak={streak} history={history} />

        {exercise && <FocusPanel patterns={coach.focus} fixed={coach.fixed} />}

        {error && <ErrorNotice {...error} className="mb-4" />}
        {selected.length === 0 && (
          <Alert className="mb-4">
            <AlertDescription>{t("noTenses")}</AlertDescription>
          </Alert>
        )}
        {empty && (
          <Alert className="mb-4">
            <AlertDescription className="flex items-center gap-4">
              <Mascot state="searching" className="h-20" />
              {t("noExercises")}
            </AlertDescription>
          </Alert>
        )}

        <motion.div
          animate={
            result
              ? ok
                ? { scale: [1, 1.015, 1] }
                : { x: [0, -10, 10, -6, 6, -2, 0] }
              : { x: 0, scale: 1 }
          }
          transition={{ duration: ok ? 0.35 : 0.45 }}
        >
          <Card
            className={cn(
              "rounded-3xl transition-[box-shadow,border-color] duration-300",
              result && (ok ? "border-success/60 shadow-lg shadow-success/10" : "border-destructive/40"),
            )}
          >
            <CardContent>
              {!exercise && returning ? (
                <Welcome today={history} tenses={selected} canLoad={canLoad} busy={busy} onStart={loadNext} />
              ) : !exercise ? (
                <div className="flex items-end gap-4 sm:gap-6" data-testid="trainer-intro">
                  <div className="min-w-0 flex-1 py-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-primary">{t("intro.eyebrow")}</p>
                    <h2 className="mt-1 text-xl font-extrabold leading-tight sm:text-2xl">{t("intro.title")}</h2>
                    <p className="mt-2 text-muted-foreground">{t("intro.text")}</p>
                    <ol className="mt-4 space-y-2.5">
                      {(["choose", "write", "review"] as const).map((step, i) => (
                        <li key={step} className="flex gap-3 text-sm">
                          <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-primary">
                            {i + 1}
                          </span>
                          <span className="pt-0.5">{t(`intro.${step}`)}</span>
                        </li>
                      ))}
                    </ol>
                    <Button size="lg" className="mt-6 rounded-full px-8" disabled={!canLoad} onClick={loadNext}>
                      {busy && <Loader2 className="animate-spin" />}
                      {t("start")}
                    </Button>
                  </div>
                  {/* The fox points left, at the explanation. */}
                  <Image
                    src="/mascot/fox-point.png"
                    alt=""
                    width={480}
                    height={622}
                    priority
                    className="hidden w-36 shrink-0 self-end sm:block lg:w-48"
                  />
                </div>
              ) : (
                <form onSubmit={check}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-muted-foreground">{t("translate")}</p>
                    <div className="flex items-center gap-1.5">
                      <ReasonBadge reason={exercise.reason} />
                      <AnimatePresence mode="popLayout" initial={false}>
                        {guessing ? null : hintShown || result || guess ? (
                          <motion.span
                            key="tense"
                            initial={{ opacity: 0, scale: 0.8 }}
                            animate={{ opacity: 1, scale: 1 }}
                            data-testid="tense-hint"
                          >
                            <Badge variant="secondary" className="h-6">
                              {isTenseId(exercise.tenseId) ? getTense(exercise.tenseId).name : exercise.tenseId}
                            </Badge>
                          </motion.span>
                        ) : (
                          <motion.span key="hint" exit={{ opacity: 0, scale: 0.8 }}>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              className="h-6 rounded-full px-2.5 text-xs"
                              onClick={() => {
                                setHintShown(true);
                                inputRef.current?.focus();
                              }}
                            >
                              <Lightbulb className="size-3.5" /> {t("showHint")}
                            </Button>
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <Badge variant="outline" className="h-6">{exercise.level}</Badge>
                    </div>
                  </div>
                  <AnimatePresence mode="wait">
                    <motion.p
                      key={exercise.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.2 }}
                      className="mb-5 mt-2 text-2xl font-bold leading-snug sm:text-3xl"
                      data-testid="source-text"
                    >
                      {exercise.sourceText}
                    </motion.p>
                  </AnimatePresence>
                  {options && isTenseId(exercise.tenseId) && (
                    <TenseQuiz options={options} target={exercise.tenseId} guess={guess} score={guesses} onPick={pickTense} />
                  )}
                  <div hidden={guessing}>
                    <Label htmlFor="answer" className="mb-2">
                      {t("answerLabel")}
                    </Label>
                    <Textarea
                      ref={inputRef}
                      id="answer"
                      rows={2}
                      lang="en"
                      spellCheck={false}
                      autoComplete="off"
                      maxLength={500}
                      value={answer}
                      disabled={busy || !!result}
                      className="rounded-2xl text-lg"
                      onChange={(e) => setAnswer(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          e.currentTarget.form?.requestSubmit();
                        }
                      }}
                    />
                    <div className="mt-4 flex flex-wrap items-center gap-3">
                      {!result ? (
                        <>
                          <Button type="submit" size="lg" className="rounded-full px-8" disabled={busy || !answer.trim()}>
                            {busy && <Loader2 className="animate-spin" />}
                            {t("check")}
                          </Button>
                          <Button type="button" variant="ghost" size="lg" className="rounded-full" disabled={!canLoad} onClick={loadNext}>
                            <SkipForward /> {t("skip")}
                          </Button>
                          <KeyHints items={[["Enter", t("hintCheck")], ["Shift + Enter", t("hintNewline")]]} />
                        </>
                      ) : (
                        <>
                          <Button type="button" size="lg" className="rounded-full px-8" onClick={loadNext} disabled={!canLoad}>
                            {busy && <Loader2 className="animate-spin" />}
                            {t("next")}
                          </Button>
                          <KeyHints items={[["Enter", t("hintNext")]]} />
                        </>
                      )}
                    </div>
                  </div>
                </form>
              )}
            </CardContent>
          </Card>
        </motion.div>

        {result && <FeedbackCard feedback={result.feedback} answer={answer} />}
      </section>
    </div>
  );
}

function Welcome({
  today,
  tenses,
  canLoad,
  busy,
  onStart,
}: {
  today: boolean[];
  tenses: TenseId[];
  canLoad: boolean;
  busy: boolean;
  onStart: () => void;
}) {
  const t = useTranslations("train.welcome");
  const correct = today.filter(Boolean).length;
  return (
    <div className="flex flex-col gap-4 py-1 sm:flex-row sm:items-center sm:justify-between" data-testid="trainer-welcome">
      <div className="min-w-0">
        <h2 className="text-xl font-extrabold">{t("title")}</h2>
        <p className="mt-1 text-muted-foreground">
          {today.length ? t("today", { answers: today.length, correct }) : t("notToday")}
        </p>
        {tenses.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {tenses.map((id) => (
              <Badge key={id} variant="secondary" className="rounded-full font-medium">
                {getTense(id).name}
              </Badge>
            ))}
          </div>
        )}
      </div>
      <Button size="lg" className="shrink-0 rounded-full px-8" disabled={!canLoad} onClick={onStart}>
        {busy && <Loader2 className="animate-spin" />}
        {t("continue")}
      </Button>
    </div>
  );
}

function SessionBar({ answered, correct, streak, history }: { answered: number; correct: number; streak: number; history: boolean[] }) {
  const t = useTranslations("train");
  const recent = history.slice(-HISTORY_DOTS);
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border bg-card px-4 py-3 text-sm">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("today")}</span>
      <SessionStat icon={Target} label={t("sessionAnswers")} value={answered} />
      <SessionStat icon={Check} label={t("sessionCorrect")} value={correct} tone="text-success" />
      <SessionStat icon={Flame} label={t("sessionStreak")} value={streak} tone="text-brand" />
      <ol aria-label={t("sessionHistory")} className="ml-auto flex items-center gap-1">
        {Array.from({ length: HISTORY_DOTS }, (_, i) => {
          const r = recent[i];
          return (
            <li key={i} className="flex size-2.5 items-center justify-center">
              {r === undefined ? (
                <span className="size-2 rounded-full bg-muted" />
              ) : (
                <motion.span
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 500, damping: 20 }}
                  className={cn("size-2.5 rounded-full", r ? "bg-success" : "bg-destructive/70")}
                >
                  <span className="sr-only">{r ? t("correct") : t("incorrect")}</span>
                </motion.span>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function SessionStat({ icon: Icon, label, value, tone }: { icon: typeof Target; label: string; value: number; tone?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <Icon className={cn("size-4 text-muted-foreground", tone)} aria-hidden="true" />
      <span className="text-muted-foreground">{label}</span>
      <motion.span key={value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="font-bold tabular-nums">
        {value}
      </motion.span>
    </div>
  );
}

function KeyHints({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="hidden items-center gap-3 text-xs text-muted-foreground sm:flex">
      {items.map(([key, label]) => (
        <span key={key} className="flex items-center gap-1.5">
          <kbd className="rounded-md border bg-muted px-1.5 py-0.5 font-sans text-[11px] font-semibold text-foreground">{key}</kbd>
          {label}
        </span>
      ))}
    </div>
  );
}
