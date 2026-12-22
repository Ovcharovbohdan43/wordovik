import { env } from "@/lib/env";
import { createDb, type Db } from "./client";

export type { Db } from "./client";
export * as tables from "./schema";

// Survive dev-server hot reloads: one connection pool per process.
const globalForDb = globalThis as unknown as { __dbPromise?: Promise<Db> };

export function getDb(): Promise<Db> {
  globalForDb.__dbPromise ??= createDb(env().DATABASE_URL).then(async (db) => {
    if (env().SEED_DEMO_BANK) {
      const { seedDemoBankIfEmpty } = await import("@/modules/translation-tenses/bank");
      await seedDemoBankIfEmpty(db);
      const { seedDemoWordsIfEmpty } = await import("@/modules/words/list");
      await seedDemoWordsIfEmpty(db);
    }
    return db;
  });
  return globalForDb.__dbPromise;
}
