import { NextRequest } from "next/server";
import type { Db } from "@/lib/db/client";
import { MemoryKeyValueStore, WindowRateLimiter } from "@/lib/kv/memory";
import { bankItemId, importBank, type BankItem } from "@/modules/translation-tenses/bank";
import { FakeAnswerChecker } from "@/modules/translation-tenses/checker";
import { createTestDb, createTestUser } from "../helpers/db";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));
const holder = vi.hoisted(() => ({ db: null as unknown }));

vi.mock("@/lib/auth/server", () => ({
  getSessionUser: async () => (session.user ? { ...session.user, email: "a@b.c", name: "A", uiLocale: "ru" } : null),
}));
vi.mock("@/lib/db", () => ({ getDb: async () => holder.db }));
vi.mock("@/modules/translation-tenses/deps", () => ({
  getCheckDeps: async () => {
    const store = new MemoryKeyValueStore();
    return {
      db: holder.db,
      store,
      limiter: new WindowRateLimiter(store, 10, 60, "rl"),
      checker: new FakeAnswerChecker(),
      limits: { dailyChecksPerUser: 10, dailyBudgetUsd: 1 },
    };
  },
}));

const { POST } = await import("@/app/api/attempts/route");
const { GET } = await import("@/app/api/exercises/next/route");

const item: BankItem = { tenseId: "past_simple", level: "A1", ru: "Я пришёл.", uk: "Я прийшов.", accepted: ["I came."] };

beforeAll(async () => {
  const db: Db = await createTestDb();
  holder.db = db;
  await createTestUser(db, "u1");
  await importBank(db, [item]);
});

function post(body: unknown) {
  return POST(new Request("http://localhost/api/attempts", { method: "POST", body: JSON.stringify(body) }));
}

function get(qs: string) {
  return GET(new NextRequest(`http://localhost/api/exercises/next?${qs}`));
}

describe("POST /api/attempts", () => {
  it("requires a session", async () => {
    session.user = null;
    const res = await post({ exerciseId: bankItemId(item), answer: "I came", locale: "ru" });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
  });

  it("validates the body", async () => {
    session.user = { id: "u1" };
    const res = await post({ exerciseId: "", answer: "", locale: "de" });
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe("invalid_input");
  });

  it("checks an answer", async () => {
    session.user = { id: "u1" };
    const res = await post({ exerciseId: bankItemId(item), answer: "I came", locale: "ru" });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ isCorrect: true, checkedBy: "exact" });
  });

  it("maps domain errors to status codes", async () => {
    session.user = { id: "u1" };
    const res = await post({ exerciseId: "missing", answer: "I came", locale: "ru" });
    expect(res.status).toBe(404);
  });
});

describe("GET /api/exercises/next", () => {
  it("returns an exercise in the requested locale", async () => {
    session.user = { id: "u1" };
    const res = await get("tenses=past_simple&locale=uk");
    expect(res.status).toBe(200);
    expect((await res.json()).exercise).toMatchObject({ sourceText: "Я прийшов." });
  });

  it("says why the sentence was chosen and does not repeat the ones just shown", async () => {
    session.user = { id: "u1" };
    const body = await (await get("tenses=past_simple&locale=ru")).json();
    expect(body.exercise.reason.kind).toEqual(expect.any(String));
    expect(body.focus).toEqual(expect.any(Array));
    // Everything was just shown: the only sentence is better than nothing.
    expect((await (await get(`tenses=past_simple&locale=ru&exclude=x,${body.exercise.id}`)).json()).exercise).not.toBeNull();
  });

  it("rejects unknown tenses", async () => {
    session.user = { id: "u1" };
    expect((await get("tenses=bogus&locale=ru")).status).toBe(400);
  });
});
