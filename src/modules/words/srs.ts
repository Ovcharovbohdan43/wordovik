/**
 * Spaced repetition (Leitner-style boxes). Each correct answer moves a word one stage up and
 * pushes the next review further out; a mistake drops it two stages and brings it back soon.
 */

/** Days until the next review after reaching a stage (index = stage). */
export const STAGE_INTERVAL_DAYS = [0, 1, 3, 7, 14, 30, 60, 120] as const;
export const MAX_STAGE = STAGE_INTERVAL_DAYS.length - 1;
/** A word counts as learned once its interval reaches two weeks. */
export const LEARNED_STAGE = 4;
/** After a mistake the word comes back within the same day. */
export const RELEARN_MINUTES = 10;
export const NEW_WORDS_PER_DAY = 10;
export const MAX_REVIEWS_PER_SESSION = 30;

export interface SrsState {
  stage: number;
  reps: number;
  lapses: number;
  streak: number;
}

export const INITIAL_SRS: SrsState = { stage: 0, reps: 0, lapses: 0, streak: 0 };

export function schedule(state: SrsState, correct: boolean, now: Date): SrsState & { dueAt: Date } {
  if (correct) {
    const stage = Math.min(state.stage + 1, MAX_STAGE);
    return {
      stage,
      reps: state.reps + 1,
      lapses: state.lapses,
      streak: state.streak + 1,
      dueAt: new Date(now.getTime() + STAGE_INTERVAL_DAYS[stage]! * 86_400_000),
    };
  }
  return {
    stage: Math.max(0, state.stage - 2),
    reps: state.reps + 1,
    lapses: state.lapses + 1,
    streak: 0,
    dueAt: new Date(now.getTime() + RELEARN_MINUTES * 60_000),
  };
}

export const isLearned = (stage: number) => stage >= LEARNED_STAGE;
