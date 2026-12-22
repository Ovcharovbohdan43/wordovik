import { MemoryKeyValueStore, WindowRateLimiter } from "@/lib/kv/memory";
import { FakeTextTranslator } from "@/modules/translator/deepl";

const session = vi.hoisted(() => ({ user: null as null | { id: string } }));

vi.mock("@/lib/auth/server", () => ({
  getSessionUser: async () => (session.user ? { ...session.user, email: "a@b.c", name: "A", uiLocale: "uk" } : null),
}));
vi.mock("@/modules/translator/deps", () => {
  const store = new MemoryKeyValueStore();
  return {
    getTranslatorDeps: async () => ({
      translator: new FakeTextTranslator(),
      store,
      limiter: new WindowRateLimiter(store, 100, 60, "rl:t"),
      limits: { dailyCharsPerUser: 10_000 },
    }),
  };
});

const { POST } = await import("@/app/api/translate/route");
const post = (body: unknown) =>
  POST(new Request("http://localhost/api/translate", { method: "POST", body: JSON.stringify(body), headers: { "content-type": "application/json" } }));

it("requires a signed-in user", async () => {
  session.user = null;
  expect((await post({ text: "cat", locale: "uk" })).status).toBe(401);
});

it("translates for a signed-in user and validates input", async () => {
  session.user = { id: "u1" };
  const res = await post({ text: "cat", locale: "uk" });
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ text: "[UK] cat", from: "en", to: "uk", canAddToDictionary: true });
  expect((await post({ text: "", locale: "uk" })).status).toBe(400);
  expect((await post({ text: "cat", locale: "de" })).status).toBe(400);
  expect((await post({ text: "a".repeat(1001), locale: "uk" })).status).toBe(400);
});
