/** "Later" hides the offer for a day; the offer for a week ends when the next week's offer starts. */
const KEY = "wordovik:report-snooze";
const SNOOZE_MS = 24 * 3600 * 1000;

export function isSnoozed(weekStart: string, now = Date.now()): boolean {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return false;
    const v = JSON.parse(raw) as { week?: string; until?: number };
    return v.week === weekStart && typeof v.until === "number" && v.until > now;
  } catch {
    return false;
  }
}

export function snooze(weekStart: string, now = Date.now()): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ week: weekStart, until: now + SNOOZE_MS }));
  } catch {
    // Private mode: the offer simply comes back on the next visit.
  }
}
