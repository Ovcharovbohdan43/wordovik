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
    BETTER_AUTH_URL: "https://example.com",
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

  it("refuses a local site address: links in letters and sign-in would not work", () => {
    expect(() => parseEnv({ ...prod, BETTER_AUTH_URL: undefined })).toThrow(/BETTER_AUTH_URL/);
  });

  it("takes Redis from the variables Vercel creates, unless ours are set", () => {
    const kv = { KV_REST_API_URL: "https://kv.example.com", KV_REST_API_TOKEN: "kv" };
    expect(parseEnv(kv)).toMatchObject({ UPSTASH_REDIS_REST_URL: "https://kv.example.com", UPSTASH_REDIS_REST_TOKEN: "kv" });
    expect(parseEnv({ ...kv, UPSTASH_REDIS_REST_URL: "https://own.example.com" }).UPSTASH_REDIS_REST_URL).toBe("https://own.example.com");
  });

  it("checks a production deploy on Vercel even without APP_ENV, but not a preview", () => {
    expect(() => parseEnv({ VERCEL_ENV: "production" })).toThrow(/SECRET/);
    expect(parseEnv({ ...prod, APP_ENV: undefined, VERCEL_ENV: "production" }).APP_ENV).toBe("production");
    expect(() => parseEnv({ VERCEL_ENV: "preview" })).not.toThrow();
  });
});

it("env() validates process.env once", async () => {
  vi.resetModules();
  const { env } = await import("./env");
  expect(env()).toBe(env());
});
