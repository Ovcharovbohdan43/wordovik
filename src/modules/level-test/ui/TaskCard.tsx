"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { LevelTask } from "../types";
import { ClipPlayer } from "./ClipPlayer";
import { LevelFox } from "./LevelFox";
import { Sentence } from "./Sentence";

const PLAYS = 2;
/** A talk is heard for three questions. */
const TALK_PLAYS = 3;

interface Props {
  task: LevelTask;
  busy: boolean;
  /** Plays used up per recording: kept by the test, since the questions of a talk share one. */
  plays: Record<string, number>;
  onPlay: (src: string) => void;
  onAnswer: (answer: string | null) => void;
  onSkipListening: () => void;
}

/** One task of the test. Give it a new `key` for every task, so nothing is left from the last one. */
export function TaskCard({ task, busy, plays, onPlay, onAnswer, onSkipListening }: Props) {
  const t = useTranslations("level");
  const titleRef = useRef<HTMLHeadingElement>(null);
  const [answer, setAnswer] = useState("");
  const typed = task.kind !== "choice";

  // The last task is gone together with its buttons: keep the keyboard and the screen reader in place.
  useEffect(() => titleRef.current?.focus(), []);

  const field = {
    value: answer,
    disabled: busy,
    lang: "en",
    "aria-label": t("answerLabel"),
    // The browser must not correct the mistakes the test looks for.
    spellCheck: false,
    autoCorrect: "off",
    autoCapitalize: "off",
    autoComplete: "off",
    maxLength: 300,
    className: "w-full rounded-2xl border bg-background px-4 py-3 text-lg outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/30",
  };

  return (
    <Card className="rounded-3xl">
      <CardContent className={task.passage ? "grid gap-6 md:grid-cols-2" : "grid gap-5 sm:grid-cols-[auto_1fr] sm:items-center sm:gap-8"}>
        {task.passage ? (
          <article lang="en" className="rounded-2xl bg-muted/60 p-4 sm:p-5" data-testid="passage">
            <h3 className="mb-2 font-bold">{task.passage.title}</h3>
            <p className="whitespace-pre-line leading-relaxed">{task.passage.text}</p>
          </article>
        ) : (
          <LevelFox set="test" level={task.level} className="mx-auto h-28 sm:h-56" priority />
        )}
        <div className="min-w-0" data-testid="level-question" data-kind={task.kind}>
          <p className="text-sm font-medium text-muted-foreground">
            {t(`ask.${task.talk ? "talk" : task.kind === "choice" ? task.skill : task.kind}`)}
          </p>
          {task.talk && (
            <h3 lang="en" className="mt-2 font-bold">
              {task.talk}
            </h3>
          )}
          {task.audio && (
            <div className="mb-4 mt-3">
              <ClipPlayer src={task.audio} limit={task.talk ? TALK_PLAYS : PLAYS} plays={plays[task.audio] ?? 0} onPlay={() => onPlay(task.audio!)} />
            </div>
          )}
          {task.given && (
            <p lang="en" className="mt-2 text-lg">
              {task.given}
            </p>
          )}
          <h2 ref={titleRef} tabIndex={-1} lang={task.text ? "en" : undefined} className="mb-4 mt-1 text-xl font-bold outline-none sm:text-2xl">
            {task.text ? <Sentence text={task.text} /> : t("dictation")}
          </h2>
          {task.keyword && (
            <p className="mb-3 text-sm">
              {t("keyword")}{" "}
              <strong lang="en" className="rounded-md bg-muted px-2 py-0.5 tracking-wide">
                {task.keyword}
              </strong>
            </p>
          )}
          {typed ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (answer.trim() && !busy) onAnswer(answer);
              }}
            >
              {task.kind === "dictation" ? (
                <textarea {...field} rows={3} onChange={(e) => setAnswer(e.target.value)} />
              ) : (
                <input {...field} type="text" onChange={(e) => setAnswer(e.target.value)} />
              )}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button type="submit" size="lg" className="rounded-full px-6" disabled={busy || !answer.trim()}>
                  {t("next")} <ArrowRight aria-hidden="true" />
                </Button>
                <Button type="button" size="lg" variant="ghost" className="rounded-full" disabled={busy} onClick={() => onAnswer(null)}>
                  {t("dontKnow")}
                </Button>
              </div>
            </form>
          ) : (
            <>
              <div className={task.passage || task.audio ? "grid gap-2.5" : "grid gap-2.5 sm:grid-cols-2"}>
                {task.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    lang="en"
                    disabled={busy}
                    onClick={() => onAnswer(o)}
                    className="rounded-2xl border bg-background px-4 py-3 text-left font-medium transition-colors enabled:hover:border-primary"
                  >
                    {o}
                  </button>
                ))}
              </div>
              <Button variant="ghost" className="mt-3 rounded-full" disabled={busy} onClick={() => onAnswer(null)}>
                {t("dontKnow")}
              </Button>
            </>
          )}
          {task.skill === "listening" && (
            <button type="button" disabled={busy} onClick={onSkipListening} className="mt-2 block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">
              {t("skipListening")}
            </button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
