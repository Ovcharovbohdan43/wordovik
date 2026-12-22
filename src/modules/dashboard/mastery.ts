/** Client-safe progress rules (no DB imports): shared by queries and UI. */

/** Answers per day that count as "goal reached". A per-user setting later. */
export const DAILY_GOAL = 20;
/** Answers enough to judge accuracy: until then bars and map cells stay pale. */
export const ENOUGH_ATTEMPTS = 10;

export type MasteryLevel = "new" | "learning" | "mastered";

/** Only a passed topic test makes a tense mastered; training alone keeps it in progress. */
export function masteryLevel(attempts: number, testPassed: boolean): MasteryLevel {
  return testPassed ? "mastered" : attempts > 0 ? "learning" : "new";
}
