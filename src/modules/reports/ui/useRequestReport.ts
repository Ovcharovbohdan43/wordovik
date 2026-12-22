"use client";

import { useState } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { ApiError } from "@/lib/api-client";
import type { Locale } from "@/i18n/locales";
import { requestWeeklyReport } from "./api";

/** Asks for last week's report (the only step that costs money) and opens it. */
export function useRequestReport(onDone?: () => void) {
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    setPending(true);
    setError(null);
    try {
      const report = await requestWeeklyReport(locale);
      onDone?.();
      router.push(`/reports/${report.weekStart}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.code : "unknown");
      setPending(false);
    }
  }

  return { run, pending, error };
}
