import { defineConfig, devices } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/ru`,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    env: {
      // E2E runs against an isolated in-memory database and a fake AI checker: no cost, deterministic.
      DATABASE_URL: "pglite://memory",
      AI_CHECKER: "fake",
      DICTIONARY_PROVIDER: "fake",
      BETTER_AUTH_SECRET: "4f9c2a7e1b8d3f6a0c5e9b2d7a4f1c8e3b6d0a9f2c5e8b1d",
      BETTER_AUTH_URL: `http://localhost:${PORT}`,
      SEED_DEMO_BANK: "1",
    },
  },
});
