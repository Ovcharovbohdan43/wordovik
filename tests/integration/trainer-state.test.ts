import type { Db } from "@/lib/db/client";
import { attempt, exercise } from "@/lib/db/schema";
import { getTrainerState } from "@/modules/translation-tenses/trainer-state";
import { createTestDb, createTestUser } from "../helpers/db";

let db: Db;
let n = 0;
const answer = (at: string, tenseId: string, isCorrect: boolean) =>
  db.insert(attempt).values({
    id: `a${++n}`, userId: "u1", exerciseId: "ex", tenseId, answer: "x", normalizedAnswer: "x",
    isCorrect, feedbackLocale: "ru", checkedBy: "exact", createdAt: new Date(at),
  });

beforeAll(async () => {
  db = await createTestDb();
  await createTestUser(db, "u1");
  await createTestUser(db, "new");
  await db.insert(exercise).values({ id: "ex", type: "translation_tenses", tenseId: "past_simple", level: "A1", sourceRu: "a", sourceUk: "b", acceptedAnswers: ["x"] });
  await answer("2026-12-19T22:00:00Z", "present_perfect", false);
  await answer("2026-12-20T08:00:00Z", "past_simple", true);
  await answer("2026-12-20T09:00:00Z", "future_simple", false);
  await answer("2026-12-20T10:00:00Z", "past_simple", true);
});

it("returns today's results in order, all-time count and recent tenses", async () => {
  expect(await getTrainerState(db, "u1", new Date("2026-12-20T12:00:00Z"))).toEqual({
    totalAnswers: 4,
    today: [true, false, true],
    recentTenses: ["past_simple", "future_simple", "present_perfect"],
  });
});

it("marks a first visit", async () => {
  expect(await getTrainerState(db, "new")).toEqual({ totalAnswers: 0, today: [], recentTenses: [] });
});
