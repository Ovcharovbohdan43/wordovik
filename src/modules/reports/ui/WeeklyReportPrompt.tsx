"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Loader2, TrendingUp, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { usePathname } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import type { ReportStatus } from "../types";
import { fetchReportStatus } from "./api";
import { isSnoozed, snooze } from "./snooze";
import { useRequestReport } from "./useRequestReport";

/** Weekly notification: "want to see how you are doing?". Nothing is generated until the learner says yes. */
export function WeeklyReportPrompt() {
  const t = useTranslations("reports.prompt");
  const te = useTranslations("errors");
  const { data: session } = authClient.useSession();
  const pathname = usePathname();
  const [status, setStatus] = useState<ReportStatus | null>(null);
  const [hidden, setHidden] = useState(false);
  const userId = session?.user.id;
  const { run, pending, error } = useRequestReport(() => setHidden(true));

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchReportStatus()
      .then((s) => !cancelled && setStatus(s))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const visible =
    !!userId &&
    !!status &&
    status.available &&
    status.access &&
    !status.ready &&
    !hidden &&
    !pathname.startsWith("/reports") &&
    !isSnoozed(status.weekStart);

  function later() {
    if (status) snooze(status.weekStart);
    setHidden(true);
  }

  return (
    <AnimatePresence>
      {visible && (
        <motion.aside
          role="dialog"
          aria-labelledby="weekly-report-title"
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1, transition: { delay: 1, type: "spring", stiffness: 260, damping: 24 } }}
          exit={{ opacity: 0, y: 16, transition: { duration: 0.15 } }}
          className="fixed inset-x-4 bottom-4 z-50 rounded-3xl border bg-card p-5 shadow-xl shadow-black/10 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[23rem]"
        >
          <button
            type="button"
            onClick={later}
            aria-label={t("close")}
            className="absolute right-3 top-3 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
          <div className="flex gap-3.5 pr-6">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-accent">
              <TrendingUp className="size-5 text-primary" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("title")}</p>
              <h2 id="weekly-report-title" className="mt-0.5 font-bold leading-snug">
                {t("question")}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">{t("note")}</p>
            </div>
          </div>
          {error && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {te.has(error) ? te(error) : te("unknown")}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <Button className="flex-1 rounded-full" onClick={run} disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="animate-spin" /> {t("writing")}
                </>
              ) : (
                t("yes")
              )}
            </Button>
            <Button variant="ghost" className="rounded-full" onClick={later} disabled={pending}>
              {t("later")}
            </Button>
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
