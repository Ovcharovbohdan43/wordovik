import type { Locale } from "@/i18n/locales";
import type { TenseId } from "@/modules/tenses/tenses";
import type { NextExercise } from "../selection";
import type { CheckAttemptOutput } from "../service";

import { request } from "@/lib/api-client";

export { ApiError } from "@/lib/api-client";

/** `exclude` is the sentence on the screen, so skipping it brings a different one. */
export function fetchNextExercise(tenses: readonly TenseId[], locale: Locale, exclude?: string) {
  const qs = new URLSearchParams({ tenses: tenses.join(","), locale, ...(exclude && { exclude }) });
  return request<{ exercise: NextExercise | null }>(`/api/exercises/next?${qs}`);
}

export function submitAttempt(exerciseId: string, answer: string, locale: Locale) {
  return request<CheckAttemptOutput>("/api/attempts", {
    method: "POST",
    body: JSON.stringify({ exerciseId, answer, locale }),
  });
}
