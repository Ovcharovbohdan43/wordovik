"use client";

import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { studyLevel } from "../levels";
import type { LevelResult } from "../types";
import { wantGuestResult } from "./guest-run";

/** Invites a guest to sign up; the result moves into the new account. */
export function SaveResult({ result }: { result: LevelResult }) {
  const t = useTranslations("level.guest");
  return (
    <section className="rounded-3xl border-2 border-primary/40 bg-card p-5 text-center sm:p-7" data-testid="save-result">
      <h3 className="text-xl font-extrabold sm:text-2xl">{t("saveTitle")}</h3>
      <p className="mx-auto mt-2 max-w-lg text-muted-foreground">{t("saveText", { level: studyLevel(result.level), count: result.review.length })}</p>
      <Button asChild size="lg" className="group mt-5 rounded-full px-7">
        <Link href="/sign-up" onClick={wantGuestResult}>
          {t("signUp")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
        </Link>
      </Button>
      <p className="mt-3 text-sm text-muted-foreground">
        {t("haveAccount")}{" "}
        <Link href="/sign-in" onClick={wantGuestResult} className="font-semibold text-primary underline underline-offset-4">
          {t("signIn")}
        </Link>
      </p>
      <p className="mt-3 text-xs text-muted-foreground">{t("kept")}</p>
    </section>
  );
}
