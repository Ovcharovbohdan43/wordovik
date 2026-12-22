import { replaySchedule, type AnswerRow } from "./review";

const DAY = 86_400_000;
const start = new Date("2026-12-01T10:00:00Z");
const row = (exerciseId: string, isCorrect: boolean, day: number): AnswerRow => ({
  exerciseId,
  tenseId: "past_simple",
  isCorrect,
  createdAt: new Date(start.getTime() + day * DAY),
});
const dueAfter = (rows: AnswerRow[]) => (replaySchedule(rows).get("e")!.dueAt.getTime() - rows.at(-1)!.createdAt.getTime()) / DAY;

it("widens the interval with every right answer", () => {
  expect(dueAfter([row("e", true, 0)])).toBe(1);
  expect(dueAfter([row("e", true, 0), row("e", true, 1)])).toBe(3);
  expect(dueAfter([row("e", true, 0), row("e", true, 1), row("e", true, 4)])).toBe(7);
});

it("brings a mistake back within minutes and keeps sentences apart", () => {
  const reviews = replaySchedule([row("e", true, 0), row("other", true, 0), row("e", false, 1)]);
  expect(reviews.get("e")!.dueAt.getTime() - (start.getTime() + DAY)).toBe(10 * 60_000);
  expect(reviews.get("other")!.dueAt.getTime() - start.getTime()).toBe(DAY);
});
