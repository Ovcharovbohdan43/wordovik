import type { Logger } from "drizzle-orm";
import { createPgliteDb, type Db } from "@/lib/db/client";

/** Fresh, fully migrated in-memory Postgres per test file. */
export function createTestDb(options: { logger?: Logger } = {}): Promise<Db> {
  return createPgliteDb("pglite://memory", options);
}

import { user } from "@/lib/db/schema";

export async function createTestUser(db: Db, id = "user-1"): Promise<string> {
  await db.insert(user).values({ id, name: "Test", email: `${id}@example.com` });
  return id;
}
