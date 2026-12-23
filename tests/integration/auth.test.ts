import { createTestDb } from "../helpers/db";

const requestHeaders = vi.hoisted(() => ({ value: new Headers() }));
vi.mock("next/headers", () => ({
  headers: async () => requestHeaders.value,
  cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }),
}));

const mail = vi.hoisted(() => ({ sent: [] as Array<{ to: string; subject: string; text: string }> }));
vi.mock("@/lib/email", async (orig) => ({
  ...(await orig<typeof import("@/lib/email")>()),
  sendEmail: async (letter: (typeof mail.sent)[number]) => void mail.sent.push(letter),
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

  it("resets a forgotten password by the link from a letter in the learner's language, once", async () => {
    const auth = await (globalThis as { __auth?: Promise<ReturnType<typeof createAuth>> }).__auth!;
    const email = "learner@example.com";
    await auth.api.requestPasswordReset({ body: { email, redirectTo: "/uk/reset-password" } });
    expect(mail.sent).toHaveLength(1);
    expect(mail.sent[0]).toMatchObject({ to: email, subject: "Новий пароль для Wordovik" });
    const token = mail.sent[0]!.text.match(/reset-password\/([^?\s]+)/)![1]!;

    await auth.api.resetPassword({ body: { newPassword: "brand-new-password-2", token } });
    // The owner learns about the change even if it was somebody else.
    expect(mail.sent[1]).toMatchObject({ to: email, subject: "Пароль у Wordovik змінено" });
    await expect(auth.api.signInEmail({ body: { email, password: "long-password-1" } })).rejects.toThrow();
    await expect(auth.api.signInEmail({ body: { email, password: "brand-new-password-2" } })).resolves.toBeTruthy();
    await expect(auth.api.resetPassword({ body: { newPassword: "another-password-3", token } })).rejects.toThrow();
  });

  it("confirms an address by the link from a letter and then welcomes the learner, once", async () => {
    const auth = await (globalThis as { __auth?: Promise<ReturnType<typeof createAuth>> }).__auth!;
    const email = "new@example.com";
    await auth.api.signUpEmail({ body: { email, password: "long-password-1", name: "Buy now at evil.example", uiLocale: "ru" } });
    mail.sent.length = 0;
    await auth.api.sendVerificationEmail({ body: { email, callbackURL: "/ru/dashboard" } });
    expect(mail.sent[0]).toMatchObject({ to: email, subject: "Подтвердите email в Wordovik" });
    // Anyone can type any name: it must not travel in our letters.
    expect(JSON.stringify(mail.sent[0])).not.toContain("evil");
    const token = new URL(mail.sent[0]!.text.match(/https?:\S+/)![0]).searchParams.get("token")!;
    for (let i = 0; i < 2; i++) await auth.api.verifyEmail({ query: { token } });
    expect(mail.sent.map((l) => l.subject)).toEqual(["Подтвердите email в Wordovik", "С чего начать в Wordovik"]);
  });

  it("answers the same for an unknown address and sends nothing", async () => {
    const auth = await (globalThis as { __auth?: Promise<ReturnType<typeof createAuth>> }).__auth!;
    mail.sent.length = 0;
    const res = await auth.api.requestPasswordReset({ body: { email: "nobody@example.com", redirectTo: "/ru/reset-password" } });
    expect(res.status).toBe(true);
    expect(mail.sent).toHaveLength(0);
  });
});
