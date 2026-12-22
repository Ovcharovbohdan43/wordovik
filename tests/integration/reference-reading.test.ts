import type { Db } from "@/lib/db/client";
import { CATALOG } from "@/modules/grammar/catalog";
import { getTheoryProgress, markPageRead, THEORY_GOAL } from "@/modules/grammar/reading";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock("@/lib/auth/server", () => ({
  getSessionUser: async () => (session.user ? { ...session.user, email: "a@b.c", name: "A", uiLocale: "ru" } : null),
}));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));

const { POST } = await import("@/app/api/reference/read/route");
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/reference/read", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }));

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
  holder.db = db;
  await createTestUser(db, "r1");
  await createTestUser(db, "r2");
});

it("counts pages read today and in total, once per page and day", async () => {
  const day1 = new Date("2026-12-20T10:00:00Z");
  const day2 = new Date("2026-12-21T09:00:00Z");
  await markPageRead(db, "r1", "to_be", day1);
  await markPageRead(db, "r1", "to_be", day1);
  await markPageRead(db, "r1", "present_simple", day1);
  await markPageRead(db, "r1", "to_be", day2);

  expect(await getTheoryProgress(db, "r1", day1)).toMatchObject({ readToday: 2, readTotal: 2, goal: THEORY_GOAL, total: CATALOG.length });
  const today = await getTheoryProgress(db, "r1", day2);
  expect(today).toMatchObject({ readToday: 1, readTotal: 2 });
  // The next page is the first unread one in reading order.
  expect(today.next).toBe("word_order");
  expect(await getTheoryProgress(db, "r2", day2)).toMatchObject({ readToday: 0, readTotal: 0, next: "to_be" });
});

it("records a read page for the signed-in learner only", async () => {
  session.user = null;
  expect((await post({ page: "pronouns" })).status).toBe(401);
  session.user = { id: "r2" };
  expect((await post({ page: "not_a_page" })).status).toBe(400);
  expect((await post({ page: "pronouns" })).status).toBe(204);
  expect((await getTheoryProgress(db, "r2")).readToday).toBe(1);
});
