"use client";

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useLocale, useTranslations } from "next-intl";
import { ErrorNotice } from "@/components/ErrorNotice";
import { Mascot } from "@/components/Mascot";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { getTense, isTenseId, tensesByLearningOrder, type TenseGroup, type TenseId } from "@/modules/tenses/tenses";
import type { Fixed, Pattern } from "../learner";
import type { NextExercise } from "../selection";
import type { CheckAttemptOutput } from "../service";
import { ApiError, fetchNextExercise, submitAttempt } from "./api";
import { FeedbackCard } from "./FeedbackCard";
import { FixAnswer } from "./FixAnswer";
import { Disagree } from "./Disagree";
import { hasMouse } from "./has-mouse";
import { loadSession, saveSession } from "./session";
import { FocusPanel, ReasonBadge } from "./Coach";
import { SetSummaryCard } from "./SetSummaryCard";
import { SET_SIZE, type SetAnswer } from "../training-set";
import type { TrainerState } from "../trainer-state";
import { tenseOptions } from "../tense-quiz";
import { TenseQuiz } from "./TenseQuiz";

const ALL = tensesByLearningOrder();
const GROUPS: TenseGroup[] = ["present", "past", "future"];
/** Sentences shown lately are not served again right after skipping. */
const REMEMBER_SHOWN = 5;
const HEADER_HEIGHT = 64;
const SELECTION_KEY = "wordovik:train-tenses";
const MODE_KEY = "wordovik:train-mode";
type Mode = "focus" | "mixed";
/** Hints open one by one, from a nudge to the beginning of the answer. */
type HintStep = "marker" | "tense" | "start";
const NO_STATE: TrainerState = { totalAnswers: 0, today: [], recentTenses: [] };

function remember(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice simply is not remembered.
  }
}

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
  userId,
}: {
  initialTenses: TenseId[];
  /** Where the learner stopped: today's results and whether this is the first visit. */
  initialState?: TrainerState;
  /** Tenses came from a ?tenses= link: they win over the remembered selection. */
  fromLink?: boolean;
  /** Whose unfinished set to keep in this tab; without it nothing is kept. */
  userId?: string;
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
  /** How many hints are open for this sentence. */
  const [hintsOpen, setHintsOpen] = useState(0);
  // Mixed mode: the learner names the tense before translating.
  const [mode, setMode] = useState<Mode>("focus");
  const [guess, setGuess] = useState<TenseId | null>(null);
  const [guesses, setGuesses] = useState({ right: 0, total: 0 });
  /** After a mistake: the right answer is shown on request or once the sentence is corrected. */
  const [fix, setFix] = useState<"open" | "revealed" | "done">("open");
  /** The learner pressed "I don't know". */
  const [gaveUp, setGaveUp] = useState(false);
  const [set, setSet] = useState<SetAnswer[]>([]);
  const [summary, setSummary] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [coach, setCoach] = useState<{ focus: Pattern[]; fixed: Fixed[] }>({ focus: [], fixed: [] });
  const shown = useRef<string[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  /** Only the latest request for a sentence counts: the choice of tenses may change while it runs. */
  const request = useRef(0);
  const setDone = set.length >= SET_SIZE;

  const tenseId = exercise && isTenseId(exercise.tenseId) ? exercise.tenseId : null;
  const steps: HintStep[] = [...(exercise?.hints.marker && !guess ? (["marker"] as const) : []), ...(guess ? [] : (["tense"] as const)), "start"];
  const shownHints = steps.slice(0, hintsOpen);
  const tenseKnown = shownHints.includes("tense") || guess !== null || result !== null;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- a new sentence gets new options even in the same tense
  const options = useMemo(() => (tenseId ? tenseOptions(tenseId) : null), [exercise?.id, tenseId]);
  const quiz = mode === "mixed" && options && (guess !== null || !tenseKnown) ? options : null;
  const guessing = quiz !== null && guess === null;

  const ok = result?.feedback.is_correct;
  /** Nothing left to do with this sentence. */
  const settled = ok || fix === "done" || (fix === "revealed" && !gaveUp);
  const correctCount = history.filter(Boolean).length;
  const streak = history.length - 1 - history.lastIndexOf(false);
  const canLoad = !busy && selected.length > 0;
  const firstTime = initialState.totalAnswers === 0 && history.length === 0;

  // The first sentence is on the screen at once. The selection remembered on this device beats
  // "tenses practised last"; a ?tenses= link beats both and means focused practice.
  const started = useRef(false);
  const start = useEffectEvent(() => {
    const tenses = (fromLink ? null : savedSelection()) ?? initialTenses;
    setSelected(tenses);
    try {
      if (!fromLink && window.localStorage.getItem(MODE_KEY) === "mixed") setMode("mixed");
    } catch {
      // Private mode: start in the default mode.
    }
    const saved = userId ? loadSession(userId, locale) : null;
    const old = saved?.step.exercise;
    if (saved && old && isTenseId(old.tenseId) && tenses.includes(old.tenseId)) {
      setSet(saved.set);
      setSummary(saved.summary);
      setExercise(old);
      setCoach({ focus: saved.step.focus, fixed: saved.step.fixed });
      setAnswer(saved.answer);
      setHintsOpen(saved.hintsOpen);
      setGuess(saved.guess);
      setGuesses(saved.guesses);
      setResult(saved.result);
      setGaveUp(saved.gaveUp);
      setFix(saved.fix);
      shown.current = [old.id];
      return;
    }
    // Other tenses were chosen: the set goes on with a new sentence.
    if (saved && saved.set.length < SET_SIZE) setSet(saved.set);
    if (tenses.length) void loadNext(tenses);
  });
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    start();
  }, []);

  useEffect(() => {
    if (userId && exercise) saveSession(userId, locale, { set, summary, step: { exercise, ...coach }, answer, hintsOpen, guess, guesses, result, gaveUp, fix });
  }, [userId, locale, set, summary, exercise, coach, answer, hintsOpen, guess, guesses, result, gaveUp, fix]);

  /** Changes the choice of tenses; a sentence that no longer fits it is replaced unless work on it has begun. */
  function select(next: TenseId[]) {
    setSelected(next);
    remember(SELECTION_KEY, JSON.stringify(next));
    const untouched = !result && !summary && !answer.trim();
    if (untouched && next.length && !(tenseId && next.includes(tenseId))) void loadNext(next);
  }

  const toggle = (id: TenseId) =>
    select(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  function changeMode(next: Mode) {
    setMode(next);
    // Guessing among one or two tenses is not a choice.
    if (next === "mixed" && selected.length < 3) select(ALL.map((x) => x.id));
    remember(MODE_KEY, next);
  }

  function pickTense(id: TenseId) {
    if (!exercise || guess) return;
    setGuess(id);
    setGuesses((g) => ({ right: g.right + (id === exercise.tenseId ? 1 : 0), total: g.total + 1 }));
  }

  function showError(err: unknown) {
    const code = err instanceof ApiError && tErr.has(err.code) ? err.code : "unknown";
    setError({ code, message: tErr(code) });
  }

  async function loadNext(tenses: readonly TenseId[] = selected) {
    const id = ++request.current;
    setBusy(true);
    setError(null);
    try {
      const data = await fetchNextExercise(tenses, locale, shown.current);
      if (id !== request.current) return;
      setExercise(data.exercise);
      setCoach({ focus: data.focus, fixed: data.fixed });
      if (data.exercise) shown.current = [...shown.current.filter((x) => x !== data.exercise!.id), data.exercise.id].slice(-REMEMBER_SHOWN);
      setEmpty(!data.exercise);
      setAnswer("");
      setResult(null);
      setHintsOpen(0);
      setGuess(null);
      setFix("open");
      setGaveUp(false);
      setSummary(false);
      if (setDone) setSet([]);
    } catch (err) {
      if (id === request.current) showError(err);
    } finally {
      if (id === request.current) setBusy(false);
    }
  }

  /** After feedback: the next sentence, or the summary once the set is complete. */
  function goOn() {
    if (setDone) setSummary(true);
    else void loadNext();
  }

  function check(e: React.FormEvent) {
    e.preventDefault();
    if (answer.trim()) void submit(false);
  }

  async function submit(giveUp: boolean) {
    if (!exercise || !tenseId || busy) return;
    setBusy(true);
    setError(null);
    try {
      const hinted = shownHints.some((h) => h !== "marker") || undefined;
      const data = await submitAttempt(exercise.id, giveUp ? "" : answer, locale, { guessedTense: guess ?? undefined, hinted, ...(giveUp && { gaveUp: true }) });
      const { is_correct: correct, errors } = data.feedback;
      setResult(data);
      if (giveUp) {
        setAnswer("");
        setGaveUp(true);
        setFix("revealed");
      }
      setHistory((h) => [...h, correct]);
      setSet((s) => [...s, { tenseId, correct, errors: errors.map((x) => x.type), fixed: false }]);
    } catch (err) {
      showError(err);
      // The text is still there: Enter tries again.
      if (hasMouse()) inputRef.current?.focus({ preventScroll: true });
    } finally {
      setBusy(false);
    }
  }

  function onFixed() {
    setFix("done");
    setSet((s) => s.map((x, i) => (i === s.length - 1 ? { ...x, fixed: true } : x)));
  }

  // Focus the answer box for every new sentence, so the whole session runs from the keyboard.
  const firstSentence = useRef(true);
  useEffect(() => {
    if (!exercise || result || guessing) return;
    if (!firstSentence.current || hasMouse()) inputRef.current?.focus({ preventScroll: true });
    firstSentence.current = false;
  }, [exercise, result, guessing]);

  // The verdict and every new sentence start at the top of the card: bring it back under the header.
  // On a phone a mistake moves the card up to it as well, so that the field for the correction is in sight.
  useEffect(() => {
    const card = cardRef.current;
    const needsRoom = result && !result.feedback.is_correct && !summary && !hasMouse();
    if (card && (needsRoom || card.getBoundingClientRect().top < HEADER_HEIGHT)) card.scrollIntoView?.({ block: "start" });
  }, [exercise?.id, result, summary]);

  useEffect(() => {
    if (fix === "done" || (fix === "revealed" && !gaveUp)) nextRef.current?.focus({ preventScroll: true });
  }, [fix, gaveUp]);

  // Enter moves on after a right, corrected or shown answer. After a mistake it does not: a second Enter would skip the correction.
  const onEnterAfterFeedback = useEffectEvent(() => {
    if (canLoad && !summary && settled) goOn();
  });
  useEffect(() => {
    if (!result) return;
    const onKey = (e: KeyboardEvent) => {
      const onControl = e.target instanceof Element && e.target.closest("a, button, input, textarea, [role=dialog]");
      if (e.key !== "Enter" || e.repeat || onControl) return;
      e.preventDefault();
      onEnterAfterFeedback();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result]);


  return (
    <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
      <Card className="panel h-fit rounded-3xl max-lg:gap-0 max-lg:py-0 lg:sticky lg:top-24">
        <button
          type="button"
          aria-expanded={pickerOpen}
          aria-controls="tense-picker"
          onClick={() => setPickerOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 rounded-3xl px-5 py-3 text-left text-sm lg:hidden"
        >
          <span className="min-w-0">
            <span className="font-bold">{t("tensesChosen", { count: selected.length })}</span>
            <span className="text-muted-foreground"> · {t(mode === "focus" ? "modeFocus" : "modeMixed")}</span>
          </span>
          <span className="flex shrink-0 items-center gap-1 font-semibold text-primary">
            {t(pickerOpen ? "closePicker" : "openPicker")}
            <ChevronDown className={cn("size-4 transition-transform", pickerOpen && "rotate-180")} aria-hidden="true" />
          </span>
        </button>
        <CardContent id="tense-picker" className={cn("max-lg:pb-5", !pickerOpen && "max-lg:hidden")}>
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
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => select(ALL.map((x) => x.id))}>
                {t("selectAll")}
              </button>
              <button type="button" className="font-semibold text-primary hover:underline" onClick={() => select([])}>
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
        <SessionBar answered={history.length} correct={correctCount} streak={streak} set={set} />

        {exercise && !summary && <FocusPanel patterns={coach.focus} fixed={coach.fixed} />}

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
          ref={cardRef}
          className="scroll-mt-20"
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
              "panel gap-0 rounded-3xl py-0 transition-shadow duration-300 sm:rounded-[2rem]",
              result && !gaveUp && (ok ? "ring-2 ring-success/60" : "ring-2 ring-destructive/40"),
            )}
          >
            {exercise && !summary && (
              <div className="dark ink px-5 pb-6 pt-5 text-foreground sm:px-8 sm:pb-8 sm:pt-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-medium text-muted-foreground">{t("translate")}</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ReasonBadge reason={exercise.reason} />
                    {tenseKnown && tenseId && (
                      <Badge variant="secondary" className="h-6" data-testid="tense-hint">
                        {getTense(tenseId).name}
                      </Badge>
                    )}
                    <Badge variant="outline" className="h-6">{exercise.level}</Badge>
                  </div>
                </div>
                <motion.p
                  key={exercise.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                  className="mt-3 text-balance text-[1.625rem] font-extrabold leading-tight tracking-[-0.03em] sm:mt-4 sm:text-4xl"
                  data-testid="source-text"
                >
                  <SourceText text={exercise.sourceText} marker={shownHints.includes("marker") ? exercise.hints.marker : null} />
                </motion.p>
              </div>
            )}
            <CardContent className="px-5 py-5 sm:px-8 sm:py-7">
              {summary ? (
                <SetSummaryCard answers={set} busy={!canLoad} onMore={() => void loadNext()} />
              ) : !exercise ? (
                busy ? (
                  <div role="status" className="flex flex-col gap-4 py-2">
                    <span className="sr-only">{t("loading")}</span>
                    <Skeleton className="h-8 w-3/4" />
                    <Skeleton className="h-20 w-full rounded-2xl" />
                  </div>
                ) : (
                  <Button size="lg" className="rounded-full px-8" disabled={!canLoad} onClick={() => void loadNext()}>
                    {t("start")}
                  </Button>
                )
              ) : (
                <>
                  {firstTime && !result && (
                    <p data-testid="trainer-intro" className="mb-4 rounded-2xl bg-accent/60 px-4 py-3 text-sm">
                      {t("firstTime")}
                    </p>
                  )}
                  {quiz && tenseId && <TenseQuiz options={quiz} target={tenseId} guess={guess} score={guesses} onPick={pickTense} />}
                  {result ? (
                    <>
                      <FeedbackCard feedback={result.feedback} answer={answer} hideAnswer={!ok && fix === "open"} answerBelow={!ok && !gaveUp && fix === "revealed"} gaveUp={gaveUp} about={tenseId ? { tenseId, accepted: result.accepted } : undefined} />
                      {!ok && (
                        <FixAnswer
                          key={result.attemptId}
                          answer={answer}
                          corrected={result.feedback.corrected_answer}
                          accepted={result.accepted}
                          revealed={fix !== "open"}
                          done={fix === "done"}
                          copying={gaveUp}
                          onReveal={() => setFix("revealed")}
                          onFixed={onFixed}
                        >
                          <Button type="button" size="lg" variant="ghost" className="h-11 rounded-full px-4" onClick={goOn} disabled={!canLoad}>
                            {busy && <Loader2 className="animate-spin" />}
                            {t(setDone ? "toSummary" : "next")}
                          </Button>
                        </FixAnswer>
                      )}
                      {settled && (
                        <div className="mt-5 flex flex-wrap items-center gap-3">
                          <Button ref={nextRef} type="button" size="lg" className="h-12 rounded-full px-8 text-base font-bold" onClick={goOn} disabled={!canLoad}>
                            {busy && <Loader2 className="animate-spin" />}
                            {t(setDone ? "toSummary" : "next")}
                          </Button>
                          <KeyHints items={[["Enter", t("hintNext")]]} />
                        </div>
                      )}
                      {!ok && !gaveUp && <Disagree key={`disagree-${result.attemptId}`} attemptId={result.attemptId} />}
                    </>
                  ) : (
                    <form onSubmit={check} hidden={guessing}>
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
                        readOnly={busy}
                        className="min-h-20 rounded-2xl text-lg read-only:opacity-60"
                        onChange={(e) => setAnswer(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            e.currentTarget.form?.requestSubmit();
                          }
                        }}
                      />
                      <HintRow
                        steps={steps}
                        open={hintsOpen}
                        hints={exercise.hints}
                        tense={tenseId ? getTense(tenseId).name : ""}
                        onMore={() => {
                          setHintsOpen((n) => n + 1);
                          inputRef.current?.focus({ preventScroll: true });
                        }}
                      />
                      <div className="mt-4 flex flex-wrap items-center gap-2 sm:gap-3">
                        <Button type="submit" size="lg" className="h-12 rounded-full px-6 sm:px-8 text-base font-bold" disabled={busy || !answer.trim()}>
                          {busy && <Loader2 className="animate-spin" />}
                          {t("check")}
                        </Button>
                        <Button type="button" variant="outline" size="lg" className="h-12 rounded-full px-4 sm:px-5" disabled={busy} onClick={() => void submit(true)}>
                          {t("dontKnow")}
                        </Button>
                        <Button type="button" variant="ghost" size="lg" className="h-12 rounded-full px-2 sm:px-3" disabled={!canLoad} onClick={() => void loadNext()}>
                          {t("skip")} <ArrowRight className="max-sm:hidden" aria-hidden="true" />
                        </Button>
                        <KeyHints items={[["Enter", t("hintCheck")], ["Shift + Enter", t("hintNewline")]]} />
                      </div>
                    </form>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </motion.div>

      </section>
    </div>
  );
}

/** The sentence with the word that points to the tense marked, once that hint is open. */
function SourceText({ text, marker }: { text: string; marker: string | null }) {
  const at = marker ? text.indexOf(marker) : -1;
  if (!marker || at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <mark data-testid="marker" className="rounded-md bg-brand-blue/20 px-1 text-foreground">{marker}</mark>
      {text.slice(at + marker.length)}
    </>
  );
}

function HintRow({ steps, open, hints, tense, onMore }: { steps: HintStep[]; open: number; hints: NextExercise["hints"]; tense: string; onMore: () => void }) {
  const t = useTranslations("train.hints");
  const text = (step: HintStep) =>
    step === "marker" ? t("marker", { word: hints.marker ?? "" }) : step === "tense" ? t("tense", { tense }) : t("start", { words: hints.start });
  return (
    <div className="mt-2 flex flex-col items-start gap-1.5 text-sm">
      <ul role="status" data-testid="hints" className="flex flex-col gap-1">
        {steps.slice(0, open).map((step) => (
          <li key={step}>{text(step)}</li>
        ))}
      </ul>
      {open < steps.length && (
        <Button type="button" variant="outline" size="sm" className="h-7 rounded-full px-3 text-xs" onClick={onMore}>
          {t(open ? "more" : "first")}
        </Button>
      )}
    </div>
  );
}

function SessionBar({ answered, correct, streak, set }: { answered: number; correct: number; streak: number; set: readonly SetAnswer[] }) {
  const t = useTranslations("train");
  return (
    <div className="mb-4 flex flex-col panel gap-2.5 rounded-2xl border bg-card px-4 py-3 text-sm">
      <div className="flex items-center gap-3">
        <span className="shrink-0 font-semibold tabular-nums">{t("setProgress", { n: Math.min(set.length, SET_SIZE), total: SET_SIZE })}</span>
        <ol aria-label={t("sessionHistory")} className="flex flex-1 gap-1">
          {Array.from({ length: SET_SIZE }, (_, i) => {
            const a = set[i];
            return (
              <li key={i} className={cn("h-2 flex-1 rounded-full transition-colors", !a ? "bg-muted" : a.correct ? "bg-success" : a.fixed ? "bg-warning" : "bg-destructive/70")}>
                {a && <span className="sr-only">{t(a.correct ? "correct" : a.fixed ? "fixedAnswer" : "incorrect")}</span>}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <span className="text-muted-foreground">{t("today")}</span>
        <SessionStat label={t("sessionAnswers")} value={answered} />
        <SessionStat label={t("sessionCorrect")} value={correct} tone="text-success" />
        <SessionStat label={t("sessionStreak")} value={streak} tone="text-brand" />
      </div>
    </div>
  );
}

function SessionStat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="text-muted-foreground">{label}</span>
      <motion.span key={value} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className={cn("font-bold tabular-nums", tone)}>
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
