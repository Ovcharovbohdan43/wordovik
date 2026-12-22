import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  // The dev server compiles pages on first visit, which can take longer than the default 5 s.
  expect: { timeout: 15_000 },
  retries: process.env.CI ? 1 : 0,
  // In CI the reason of a failure is shown on the run page, the full report is kept as a file.
  reporter: process.env.CI ? [["list"], ["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/ru`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      // E2E runs against an isolated in-memory database and a fake AI checker: no cost, deterministic.
      NEXT_DIST_DIR: ".next-e2e",
      DATABASE_URL: "pglite://memory",
      AI_CHECKER: "fake",
      DICTIONARY_PROVIDER: "fake",
      TRANSLATOR_PROVIDER: "fake",
      BETTER_AUTH_SECRET: "4f9c2a7e1b8d3f6a0c5e9b2d7a4f1c8e3b6d0a9f2c5e8b1d",
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
      SEED_DEMO_BANK: "1",
    },
  },
});
