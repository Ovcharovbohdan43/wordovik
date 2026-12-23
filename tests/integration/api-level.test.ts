import type { Db } from "@/lib/db/client";
import type { GuestTestState, LevelTestState } from "@/modules/level-test/types";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: async () => session.user }));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));

const level = (await import("@/app/api/level/route")).GET;
const start = (await import("@/app/api/level/test/route")).POST;
const answer = (await import("@/app/api/level/test/[id]/route")).POST;
const guest = (await import("@/app/api/level/guest/route")).POST;
const claim = (await import("@/app/api/level/claim/route")).POST;
const post = (body: unknown) => new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) });
const send = (id: string, body: unknown) => answer(new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  const db: Db = await createTestDb();
  holder.db = db;
  await createTestUser(db, "u1");
  await createTestUser(db, "u2");
});

it("needs a signed-in learner", async () => {
  session.user = null;
  for (const res of [await level(), await start(), await send("x", { index: 0, answer: null }), await claim(post({ token: "x" }))]) expect(res.status).toBe(401);
});

it("runs the test to the end and reports the level", async () => {
  session.user = { id: "u1" };
  expect(await (await level()).json()).toEqual({ level: null });
  let state = (await (await start()).json()) as LevelTestState;
  expect((await send(state.id, { index: 0 })).status).toBe(400);
  while (!state.result) state = (await (await send(state.id, { index: state.answered, answer: null })).json()) as LevelTestState;
  expect(state.result.level).toBe("A1");
  expect(await (await level()).json()).toEqual({ level: "A1" });
});

it("lets a guest take the test and keep the level after signing up", async () => {
  session.user = null;
  let state = (await (await guest(post({}))).json()) as GuestTestState;
  // A half of an answer is an error, not a new test.
  expect((await guest(post({ token: state.token, index: 0 }))).status).toBe(400);
  expect((await guest(post({ token: "x".repeat(80_001) }))).status).toBe(400);
  while (!state.result) state = (await (await guest(post({ token: state.token, index: state.answered, answer: null }))).json()) as GuestTestState;
  session.user = { id: "u2" };
  expect(await (await claim(post({ token: state.token }))).json()).toEqual({ level: "A1" });
  expect(await (await level()).json()).toEqual({ level: "A1" });
});
