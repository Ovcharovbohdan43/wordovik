import type { Db } from "@/lib/db/client";
import type { LevelTestState } from "@/modules/level-test/types";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/auth/server", () => ({ getSessionUser: async () => session.user }));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));

const level = (await import("@/app/api/level/route")).GET;
const start = (await import("@/app/api/level/test/route")).POST;
const answer = (await import("@/app/api/level/test/[id]/route")).POST;
const send = (id: string, body: unknown) => answer(new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) }), { params: Promise.resolve({ id }) });

beforeAll(async () => {
  const db: Db = await createTestDb();
  holder.db = db;
  await createTestUser(db, "u1");
});

it("needs a signed-in learner", async () => {
  session.user = null;
  for (const res of [await level(), await start(), await send("x", { index: 0, answer: null })]) expect(res.status).toBe(401);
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
