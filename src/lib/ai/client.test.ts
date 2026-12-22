afterEach(() => vi.unstubAllEnvs());

async function fresh() {
  vi.resetModules();
  delete (globalThis as { __anthropic?: unknown }).__anthropic;
  return import("./client");
}

it("requires an API key", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "");
  const { getAnthropic } = await fresh();
  expect(() => getAnthropic()).toThrow(/ANTHROPIC_API_KEY/);
});

it("creates one client per process", async () => {
  vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  const { getAnthropic } = await fresh();
  expect(getAnthropic()).toBe(getAnthropic());
});
