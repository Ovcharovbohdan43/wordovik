import { exercise } from "./schema";
import { isPgliteUrl } from "./client";

afterEach(() => vi.unstubAllEnvs());

it("recognizes embedded database URLs", () => {
  expect(isPgliteUrl("pglite://memory")).toBe(true);
  expect(isPgliteUrl("postgres://u:p@h/db")).toBe(false);
});

it("opens one migrated database per process and seeds the demo bank on request", async () => {
  vi.stubEnv("DATABASE_URL", "pglite://memory");
  vi.stubEnv("SEED_DEMO_BANK", "1");
  vi.resetModules();
  delete (globalThis as { __dbPromise?: unknown }).__dbPromise;
  const { getDb } = await import("./index");
  const db = await getDb();
  expect(await getDb()).toBe(db);
  expect((await db.select().from(exercise)).length).toBeGreaterThan(0);
});
