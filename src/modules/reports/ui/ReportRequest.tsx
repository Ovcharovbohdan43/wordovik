"use client";

import { Loader2, TrendingUp } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useRequestReport } from "./useRequestReport";

/** Shown on the report page when last week's report has not been asked for yet. */
export function ReportRequest() {
  const t = useTranslations("reports");
  const te = useTranslations("errors");
  const { run, pending, error } = useRequestReport();
  return (
    <section className="mx-auto max-w-lg rounded-3xl border bg-card p-8 text-center shadow-sm">
      <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-accent">
        <TrendingUp className="size-6 text-primary" aria-hidden="true" />
      </span>
      <h1 className="mt-4 text-2xl font-extrabold">{t("prompt.question")}</h1>
      <p className="mt-2 text-muted-foreground">{t("prompt.note")}</p>
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {te.has(error) ? te(error) : te("unknown")}
        </p>
      )}
      <Button className="mt-6 rounded-full px-7" onClick={run} disabled={pending}>
        {pending ? (
          <>
            <Loader2 className="animate-spin" /> {t("prompt.writing")}
          </>
        ) : (
          t("prompt.yes")
        )}
      </Button>
    </section>
  );
}
