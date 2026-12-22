import { INITIAL_SRS, isLearned, LEARNED_STAGE, MAX_STAGE, RELEARN_MINUTES, schedule, STAGE_INTERVAL_DAYS } from "./srs";

const now = new Date("2026-12-20T10:00:00Z");
const days = (d: Date) => (d.getTime() - now.getTime()) / 86_400_000;

it("moves up one stage per correct answer and spaces reviews out", () => {
  let s = { ...INITIAL_SRS };
  const intervals: number[] = [];
  for (let i = 0; i < 4; i++) {
    const next = schedule(s, true, now);
    intervals.push(days(next.dueAt));
    s = next;
  }
  expect(intervals).toEqual([1, 3, 7, 14]);
  expect(s).toMatchObject({ stage: 4, reps: 4, streak: 4, lapses: 0 });
  expect(isLearned(s.stage)).toBe(true);
});

it("drops two stages after a mistake and brings the word back soon", () => {
  const next = schedule({ stage: 5, reps: 9, lapses: 0, streak: 6 }, false, now);
  expect(next).toMatchObject({ stage: 3, reps: 10, lapses: 1, streak: 0 });
  expect(next.dueAt.getTime() - now.getTime()).toBe(RELEARN_MINUTES * 60_000);
  expect(schedule({ ...INITIAL_SRS, stage: 1 }, false, now).stage).toBe(0);
});

it("caps at the last stage", () => {
  const next = schedule({ stage: MAX_STAGE, reps: 20, lapses: 0, streak: 20 }, true, now);
  expect(next.stage).toBe(MAX_STAGE);
  expect(days(next.dueAt)).toBe(STAGE_INTERVAL_DAYS[MAX_STAGE]);
  expect(isLearned(LEARNED_STAGE - 1)).toBe(false);
});
