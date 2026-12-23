import type { Locale } from "@/i18n/locales";
import type { TenseId } from "@/modules/tenses/tenses";
import type { NextStep } from "../selection";
import type { CheckAttemptOutput } from "../service";

import { request } from "@/lib/api-client";

export { ApiError } from "@/lib/api-client";

/** `exclude`: sentences just shown, so skipping one brings a different one. */
export function fetchNextExercise(tenses: readonly TenseId[], locale: Locale, exclude: readonly string[] = []) {
  const qs = new URLSearchParams({ tenses: tenses.join(","), locale, ...(exclude.length && { exclude: exclude.join(",") }) });
  return request<NextStep>(`/api/exercises/next?${qs}`);
}

export function submitAttempt(exerciseId: string, answer: string, locale: Locale, known: { guessedTense?: TenseId; hinted?: boolean; gaveUp?: boolean } = {}) {
  return request<CheckAttemptOutput>("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ exerciseId, answer, locale, ...known }),
  });
}

export function reportVerdict(attemptId: string) {
  return request<{ ok: true }>(`/api/attempts/${encodeURIComponent(attemptId)}/report`, { method: "POST" });
}
