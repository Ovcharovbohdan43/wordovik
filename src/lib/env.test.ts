import { parseEnv } from "./env";

describe("parseEnv", () => {
  it("applies defaults", () => {
    const env = parseEnv({});
    expect(env.ANTHROPIC_CHECK_MODEL).toBe("claude-haiku-5-5");
    expect(env.AI_CHECKER).toBe("claude");
    expect(env.RATE_LIMIT_CHECKS_PER_MINUTE).toBe(10);
  });

  const prod = {
    APP_ENV: "production",
    BETTER_AUTH_SECRET: "x".repeat(32),
    DATABASE_URL: "postgres://u:p@host/db",
  };

  it("does not apply production checks to a local production build", () => {
    expect(() => parseEnv({ NODE_ENV: "production", DATABASE_URL: "pglite://memory" })).not.toThrow();
  });

  it("accepts a valid production config", () => {
    expect(() => parseEnv(prod)).not.toThrow();
  });

  it("refuses the fake checker, missing secret or embedded DB in production", () => {
    expect(() => parseEnv({ ...prod, AI_CHECKER: "fake" })).toThrow(/fake/);
    expect(() => parseEnv({ ...prod, BETTER_AUTH_SECRET: undefined })).toThrow(/SECRET/);
    expect(() => parseEnv({ ...prod, DATABASE_URL: "pglite://memory" })).toThrow(/Postgres/);
  });
});

it("env() validates process.env once", async () => {
  vi.resetModules();
  const { env } = await import("./env");
  expect(env()).toBe(env());
});
