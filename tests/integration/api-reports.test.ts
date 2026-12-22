import type { Db } from "@/lib/db/client";
import { attempt, exercise } from "@/lib/db/schema";
import { MemoryKeyValueStore } from "@/lib/kv/memory";
import { FakeReportWriter } from "@/modules/reports/writer";
import { reportWeek } from "@/modules/reports/week";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown, writer: null as unknown }));

vi.mock("@/lib/auth/server", () => ({
  getSessionUser: async () => (session.user ? { ...session.user, email: "a@b.c", name: "A", uiLocale: "ru" } : null),
}));
vi.mock("@/modules/reports/deps", () => ({
  getReportsDeps: async () => ({
    db: holder.db,
    store: new MemoryKeyValueStore(),
    writer: holder.writer,
    access: { weekly_report: "all" },
    limits: { dailyBudgetUsd: 1 },
  }),
}));

const { GET, POST } = await import("@/app/api/reports/weekly/route");
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/reports/weekly", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }));

beforeAll(async () => {
  const db: Db = await createTestDb();
  holder.db = db;
  holder.writer = new FakeReportWriter();
  await createTestUser(db, "u1");
  await db.insert(exercise).values({
    id: "ex", type: "translation_tenses", tenseId: "past_simple", level: "A2", sourceRu: "Я пришёл.", sourceUk: "Я прийшов.", acceptedAnswers: ["I came."],
  });
  const at = new Date(`${reportWeek(new Date()).start}T12:00:00Z`);
  for (let i = 0; i < 10; i++) {
    await db.insert(attempt).values({
      id: `a${i}`, userId: "u1", exerciseId: "ex", tenseId: "past_simple", answer: "I came.", normalizedAnswer: "i came",
      isCorrect: i > 2, feedbackLocale: "ru", checkedBy: "exact", createdAt: at,
    });
  }
});

it("requires a signed-in user", async () => {
  session.user = null;
  expect((await GET()).status).toBe(401);
  expect((await post({ locale: "ru" })).status).toBe(401);
});

it("reports status for free and writes the report on request", async () => {
  session.user = { id: "u1" };
  const status = await (await GET()).json();
  expect(status).toMatchObject({ available: true, ready: false, access: true, weekStart: reportWeek(new Date()).start });
  expect((await post({ locale: "xx" })).status).toBe(400);
  const res = await post({ locale: "ru" });
  expect(res.status).toBe(200);
  expect((await res.json()).stats.answers).toBe(10);
  expect((await (await GET()).json()).ready).toBe(true);
});
