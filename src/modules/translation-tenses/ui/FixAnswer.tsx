"use client";

import { useState } from "react";
import { CircleCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { SpeakButton } from "@/components/SpeakButton";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { isFixed } from "../hints";
import { normalizeAnswer } from "../normalize";

/** After a mistake the learner puts the sentence right. Checked here against known answers: no request, no cost. */
export function FixAnswer({
  answer,
  corrected,
  accepted,
  revealed,
  onReveal,
  onFixed,
}: {
  answer: string;
  corrected: string;
  accepted: readonly string[];
  revealed: boolean;
  onReveal: () => void;
  onFixed: () => void;
}) {
  const t = useTranslations("train.fix");
  const [text, setText] = useState(answer);
  const [state, setState] = useState<"editing" | "wrong" | "fixed">("editing");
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
          <CircleCheck className="size-5" aria-hidden="true" /> {t("done")}
        </p>
        <div className="mt-1 flex items-center gap-1">
          <p lang="en" className="font-semibold">{text}</p>
          <SpeakButton text={text} />
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={check} className="mt-4" data-testid="fix">
      <Label htmlFor="fix" className="mb-2">
        {t("label")}
      </Label>
      <Textarea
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
        {state === "wrong" ? t("notYet") : t(revealed ? "copy" : "note")}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <Button type="submit" size="lg" className="rounded-full px-6" disabled={unchanged}>
          {t("check")}
        </Button>
        {!revealed && (
          <Button type="button" size="lg" variant="ghost" className="rounded-full" onClick={onReveal}>
            {t("reveal")}
          </Button>
        )}
      </div>
    </form>
  );
}
