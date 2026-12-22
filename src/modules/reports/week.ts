/** Client-safe week arithmetic. Weeks run Monday to Sunday in UTC, like every other day count in the app. */

const DAY_MS = 86_400_000;

export interface ReportWeek {
  /** Monday, YYYY-MM-DD. */
  start: string;
  /** Sunday, YYYY-MM-DD. */
  end: string;
}

export const dayString = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => dayString(new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS));

export function weekOf(day: string): ReportWeek {
  const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const start = addDays(day, -weekday);
  return { start, end: addDays(start, 6) };
}

/** The last finished week: the report for it becomes available on Monday. */
export function reportWeek(now: Date): ReportWeek {
  return weekOf(addDays(weekOf(dayString(now)).start, -7));
}

export const isWeekStart = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && weekOf(value).start === value;
