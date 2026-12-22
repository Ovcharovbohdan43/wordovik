"use client";

import { useId, useState, type FormEvent } from "react";
import { CircleCheck, Flag, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";
import { WORD_REPORT_COMMENT_MAX, WORD_REPORT_REASONS, type WordReportReason } from "../types";
import { reportWordMistake } from "./api";

/** "Found a mistake?" link under a word card: opens a short inline form and sends the report. */
export function ReportMistake({ wordId }: { wordId: string }) {
  const t = useTranslations("words.report");
  const locale = useLocale() as Locale;
  const id = useId();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<WordReportReason | null>(null);
  const [comment, setComment] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!reason || state === "sending") return;
    setState("sending");
    try {
      await reportWordMistake({ wordId, locale, reason, comment: comment.trim() || undefined });
      setState("sent");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") {
    return (
      <p className="inline-flex items-center gap-1.5 text-xs text-success" role="status" data-testid="report-thanks">
        <CircleCheck className="size-3.5" aria-hidden="true" /> {t("thanks")}
      </p>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
        data-testid="report-open"
      >
        <Flag className="size-3.5" aria-hidden="true" /> {t("open")}
      </button>
    );
  }

  return (
    <form onSubmit={send} className="w-full max-w-md rounded-2xl border bg-muted/60 p-4 text-left" data-testid="report-form">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">{t("title")}</legend>
        <div className="flex flex-wrap gap-2">
          {WORD_REPORT_REASONS.map((r) => (
            <label
              key={r}
              className={cn(
                "cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50",
                reason === r ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-accent",
              )}
            >
              <input type="radio" name={`${id}-reason`} value={r} checked={reason === r} onChange={() => setReason(r)} className="sr-only" />
              {t(`reasons.${r}`)}
            </label>
          ))}
        </div>
      </fieldset>
      <label htmlFor={`${id}-comment`} className="mt-3 mb-1 block text-xs text-muted-foreground">
        {t("comment")}
      </label>
      <Textarea
        id={`${id}-comment`}
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={WORD_REPORT_COMMENT_MAX}
        placeholder={t("placeholder")}
        className="min-h-14 bg-card"
      />
      {state === "error" && (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {t("error")}
        </p>
      )}
      <div className="mt-3 flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" className="rounded-full" onClick={() => setOpen(false)}>
          {t("cancel")}
        </Button>
        <Button type="submit" size="sm" className="rounded-full" disabled={!reason || state === "sending"}>
          {state === "sending" && <Loader2 className="animate-spin" aria-hidden="true" />}
          {t("send")}
        </Button>
      </div>
    </form>
  );
}
