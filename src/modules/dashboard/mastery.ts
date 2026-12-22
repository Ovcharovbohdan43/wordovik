/** Client-safe progress rules (no DB imports): shared by queries and UI. */

/** Answers per day that count as "goal reached". A per-user setting later. */
export const DAILY_GOAL = 20;
export const MASTERY_MIN_ATTEMPTS = 10;
export const MASTERY_MIN_ACCURACY = 0.8;

export type MasteryLevel = "new" | "learning" | "mastered";

export function masteryLevel(attempts: number, correct: number): MasteryLevel {
  if (attempts === 0) return "new";
  return attempts >= MASTERY_MIN_ATTEMPTS && correct / attempts >= MASTERY_MIN_ACCURACY ? "mastered" : "learning";
}
