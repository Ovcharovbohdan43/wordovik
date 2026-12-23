"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isFixed } from "../hints";
import { normalizeAnswer } from "../normalize";
import { hasMouse } from "./has-mouse";
import { markMissed } from "./hide-answer";

/** After a mistake the learner puts the sentence right. Checked here against known answers: no request, no cost. */
export function FixAnswer({
  answer,
  corrected,
  accepted,
  revealed,
  done = false,
  copying = false,
  children,
  onReveal,
  onFixed,
}: {
  answer: string;
  corrected: string;
  accepted: readonly string[];
  revealed: boolean;
  /** Nothing was written before: the shown answer is copied, not corrected. */
  copying?: boolean;
  /** Corrected before a reload. */
  done?: boolean;
  /** Other actions next to the buttons of the form. */
  children?: React.ReactNode;
  onReveal: () => void;
  onFixed: () => void;
}) {
  const t = useTranslations("train.fix");
  const [text, setText] = useState(done ? corrected : answer);
  const [state, setState] = useState<"editing" | "wrong" | "fixed">(done ? "fixed" : "editing");
  const field = useRef<HTMLTextAreaElement>(null);
  // The correction is the next thing to do, so typing goes on without the mouse.
  useEffect(() => {
    if (!field.current || !hasMouse()) return;
    field.current.focus({ preventScroll: true });
    field.current.setSelectionRange(field.current.value.length, field.current.value.length);
  }, []);
  const unchanged = normalizeAnswer(text) === normalizeAnswer(answer) || !text.trim();

  function check(e: React.FormEvent) {
    e.preventDefault();
    if (unchanged) return;
    const ok = isFixed(text, corrected, accepted);
    setState(ok ? "fixed" : "wrong");
    if (ok) onFixed();
  }

  if (state === "fixed") {
    return (
      <div role="status" data-testid="fixed" className="mt-4 rounded-2xl border border-success/40 bg-success-soft/60 p-4">
        <p className="flex items-center gap-2 font-bold text-success">
          <Check className="size-5" aria-hidden="true" /> {t(copying ? "copyDone" : "done")}
        </p>
        <div className="mt-1 flex items-center gap-1">
          <p lang="en" className="font-semibold">{text}</p>
          <SpeakButton text={text} />
        </div>
      </div>
    );
  }

  // The right sentence takes the place of the learner's own, with the missing words in green.
  if (revealed && !copying) {
    const pieces = markMissed(answer, corrected);
    return (
      <div className="mt-4" data-testid="revealed">
        <p id="revealed-label" className="mb-2 text-sm font-medium">{t("revealedLabel")}</p>
        <div role="group" aria-labelledby="revealed-label" className="flex min-h-16 items-start justify-between gap-2 rounded-2xl border border-success/50 bg-card px-2.5 py-2 text-lg">
          <p lang="en" data-testid="right-answer" className="py-0.5 leading-relaxed">
            {pieces.map((p, i) =>
              p.missed ? (
                <mark key={i} className="rounded-md bg-success-soft box-decoration-clone px-1 font-bold text-success">{p.text}</mark>
              ) : (
                <span key={i}>{p.text}</span>
              ),
            )}
          </p>
          <SpeakButton text={corrected} />
        </div>
        <p role="status" className="mt-2 text-sm text-muted-foreground">
          {t(pieces.some((p) => p.missed) ? "missed" : "extra")}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={check} className="mt-4" data-testid="fix">
      <Label htmlFor="fix" className="mb-2">
        {t(copying ? "copyLabel" : "label")}
      </Label>
      <Textarea
        ref={field}
        id="fix"
        rows={2}
        lang="en"
        spellCheck={false}
        autoComplete="off"
        maxLength={500}
        value={text}
        className="rounded-2xl text-lg"
        aria-describedby="fix-note"
        onChange={(e) => {
          setText(e.target.value);
          setState("editing");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            e.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <p id="fix-note" role="status" className="mt-2 text-sm text-muted-foreground">
        {state === "wrong" ? t("notYet") : t(copying ? "copy" : "note")}
      </p>
      <div className="mt-3 flex flex-wrap gap-2 sm:gap-3">
        <Button type="submit" size="lg" className="h-11 rounded-full px-6 font-bold" disabled={unchanged}>
          {t(copying ? "copyCheck" : "check")}
        </Button>
        {!revealed && (
          <Button type="button" size="lg" variant="outline" className="h-11 rounded-full px-5" onClick={onReveal}>
            {t("reveal")}
          </Button>
        )}
        {children}
      </div>
    </form>
  );
}
