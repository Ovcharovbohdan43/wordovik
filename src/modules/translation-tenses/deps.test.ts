afterEach(() => vi.unstubAllEnvs());

it("wires the fake checker, shared KV and configured limits", async () => {
  vi.stubEnv("AI_CHECKER", "fake");
  vi.stubEnv("DATABASE_URL", "pglite://memory");
  vi.stubEnv("DAILY_AI_CHECKS_PER_USER", "7");
  vi.resetModules();
  for (const k of ["__dbPromise", "__kv"]) delete (globalThis as Record<string, unknown>)[k];
  const { getCheckDeps } = await import("./deps");
  const { FakeAnswerChecker } = await import("./checker");
  const deps = await getCheckDeps();
  expect(deps.checker).toBeInstanceOf(FakeAnswerChecker);
  expect(deps.limits.dailyChecksPerUser).toBe(7);
  expect((await getCheckDeps()).checker).toBe(deps.checker);
});

it("uses Claude with the configured model by default", async () => {
  vi.stubEnv("AI_CHECKER", "claude");
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  vi.stubEnv("DATABASE_URL", "pglite://memory");
  vi.resetModules();
  for (const k of ["__dbPromise", "__kv", "__anthropic"]) delete (globalThis as Record<string, unknown>)[k];
  const { getCheckDeps } = await import("./deps");
  const { ClaudeAnswerChecker } = await import("./checker");
  expect((await getCheckDeps()).checker).toBeInstanceOf(ClaudeAnswerChecker);
});
