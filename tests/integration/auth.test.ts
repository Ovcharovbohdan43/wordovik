import { createTestDb } from "../helpers/db";

const requestHeaders = vi.hoisted(() => ({ value: new Headers() }));
vi.mock("next/headers", () => ({
  headers: async () => requestHeaders.value,
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
}));

const { createAuth, getSessionUser } = await import("@/lib/auth/server");

describe("auth", () => {
  beforeAll(async () => {
    const db = await createTestDb();
    (globalThis as { __auth?: unknown }).__auth = Promise.resolve(createAuth(db));
  });

  it("returns null without a session", async () => {
    requestHeaders.value = new Headers();
    expect(await getSessionUser()).toBeNull();
  });

  it("signs up with email/password, stores the UI locale and resolves the session from cookies", async () => {
    const auth = await (globalThis as { __auth?: Promise<ReturnType<typeof createAuth>> }).__auth!;
    await auth.api.signUpEmail({
      body: { email: "learner@example.com", password: "long-password-1", name: "Learner", uiLocale: "uk" },
    });
    const res = await auth.api.signInEmail({
      body: { email: "learner@example.com", password: "long-password-1" },
      asResponse: true,
    });
    expect(res.status).toBe(200);
    const cookie = res.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    requestHeaders.value = new Headers({ cookie });

    expect(await getSessionUser()).toMatchObject({ email: "learner@example.com", name: "Learner", uiLocale: "uk" });
  });

  it("rejects a wrong password", async () => {
    const auth = await (globalThis as { __auth?: Promise<ReturnType<typeof createAuth>> }).__auth!;
    await expect(
      auth.api.signInEmail({ body: { email: "learner@example.com", password: "wrong-password" } }),
    ).rejects.toThrow();
  });
});
