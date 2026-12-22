import { eq } from "drizzle-orm";
import type { Db } from "@/lib/db/client";
import { topicTest } from "@/lib/db/schema";
import { markPageRead } from "@/modules/grammar/reading";
import type { StoredQuestion } from "@/modules/topic-test/questions";
import { getTopicStatuses, startTest } from "@/modules/topic-test/service";
import type { TestState } from "@/modules/topic-test/types";
import { seedDemoBankIfEmpty } from "@/modules/translation-tenses/bank";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: async () => session.user }));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));

const start = (await import("@/app/api/reference/test/route")).POST;
const answer = (await import("@/app/api/reference/test/[id]/route")).POST;
const status = (await import("@/app/api/reference/status/route")).GET;
const json = (body: unknown) => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } });
const send = (id: string, index: number, text: string) => answer(json({ index, answer: text }), { params: Promise.resolve({ id }) });

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
  holder.db = db;
  await seedDemoBankIfEmpty(db);
  await createTestUser(db, "t1");
  await createTestUser(db, "t2");
});

const stored = async (id: string) => (await db.select().from(topicTest).where(eq(topicTest.id, id)))[0]!.questions as unknown as StoredQuestion[];
const solve = (q: StoredQuestion) => (q.kind === "build" ? q.accepted[0]! : q.answer);
async function take(page: string, wrong: number) {
  const state = (await (await start(json({ page, locale: "ru" }))).json()) as TestState;
  const questions = await stored(state.id);
  let last;
  for (let i = state.results.length; i < questions.length; i++) last = await (await send(state.id, i, i < wrong ? "nonsense" : solve(questions[i]!))).json();
  return { state, questions, last };
}

it("needs a signed-in learner and a real topic", async () => {
  session.user = null;
  expect((await start(json({ page: "to_be", locale: "ru" }))).status).toBe(401);
  expect((await status()).status).toBe(401);
  expect((await send("x", 0, "a")).status).toBe(401);
  session.user = { id: "t1" };
  expect((await start(json({ page: "nope", locale: "ru" }))).status).toBe(400);
  expect((await send("missing", 0, "a")).status).toBe(404);
});

it("marks a topic as learned only after a passed test", async () => {
  session.user = { id: "t1" };
  const statuses = async () => (await status()).json();
  expect(await statuses()).toEqual({ learned: [], inProgress: [] });
  await markPageRead(db, "t1", "to_be");
  expect(await statuses()).toEqual({ learned: [], inProgress: ["to_be"] });

  const failed = await take("to_be", 3);
  expect(failed.last).toMatchObject({ finished: true, passed: false });
  expect(await statuses()).toEqual({ learned: [], inProgress: ["to_be"] });

  const passed = await take("to_be", 2);
  expect(passed.state.id).not.toBe(failed.state.id);
  expect(passed.last).toMatchObject({ finished: true, passed: true });
  expect(await statuses()).toEqual({ learned: ["to_be"], inProgress: [] });

  // Failing a later run does not take the topic away.
  await take("to_be", 10);
  expect((await getTopicStatuses(db, "t1")).learned).toEqual(["to_be"]);
  expect(await getTopicStatuses(db, "t2")).toEqual({ learned: [], inProgress: [] });
});

it("never sends answers to the browser, grades in order and once, for the owner only", async () => {
  session.user = { id: "t2" };
  const res = await (await start(json({ page: "past_simple", locale: "uk" }))).text();
  expect(res).not.toMatch(/"(?:answer|accepted|explanation|key|right)"/);
  const state = JSON.parse(res) as TestState;
  const questions = await stored(state.id);
  expect((await send(state.id, 1, "x")).status).toBe(400);
  expect(await (await send(state.id, 0, solve(questions[0]!))).json()).toMatchObject({ correct: true, finished: false, passed: false });
  expect((await send(state.id, 0, solve(questions[0]!))).status).toBe(400);
  session.user = { id: "t1" };
  expect((await send(state.id, 1, "x")).status).toBe(404);

  // Coming back continues the same test; a day later there is a new one.
  expect(await startTest(db, { userId: "t2", page: "past_simple", locale: "uk" })).toMatchObject({ id: state.id, results: [true] });
  const later = await startTest(db, { userId: "t2", page: "past_simple", locale: "uk", now: new Date(Date.now() + 25 * 3600 * 1000) });
  expect(later.id).not.toBe(state.id);
});
