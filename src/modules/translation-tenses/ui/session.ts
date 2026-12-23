import type { Locale } from "@/i18n/locales";
import type { TenseId } from "@/modules/tenses/tenses";
import type { NextStep } from "../selection";
import type { CheckAttemptOutput } from "../service";
import type { SetAnswer } from "../training-set";

/** Everything on the screen, so a reload or a closed app does not throw away the set and the typed text. */
export interface SavedSession {
  set: SetAnswer[];
  summary: boolean;
  step: NextStep;
  answer: string;
  hintsOpen: number;
  guess: TenseId | null;
  guesses: { right: number; total: number };
  result: CheckAttemptOutput | null;
  gaveUp: boolean;
  fix: "open" | "revealed" | "done";
}

const KEY = "wordovik:train-session:v1";
/** Later it is a new practice, not the same one. */
const TTL_MS = 6 * 3600_000;

/** Kept in the tab only, and only for the same learner and language. */
export function saveSession(userId: string, locale: Locale, session: SavedSession) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ userId, locale, at: Date.now(), session }));
  } catch {
    // Private mode or no room: the session simply is not kept.
  }
}

export function loadSession(userId: string, locale: Locale): SavedSession | null {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(KEY) ?? "null") as { userId: string; locale: string; at: number; session: SavedSession } | null;
    return saved && saved.userId === userId && saved.locale === locale && Date.now() - saved.at < TTL_MS ? saved.session : null;
  } catch {
    return null;
  }
}
