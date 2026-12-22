import { sql } from "drizzle-orm";
import { getTableName } from "drizzle-orm";
import { schema } from "@/lib/db/schema";
import { createTestDb } from "../helpers/db";

// Supabase exposes the public schema via its REST API with a public key.
// Every table must have RLS enabled (and no policies) so only the app can read it.
it("every table has row level security enabled", async () => {
  const db = await createTestDb();
  const result = await db.execute<{ relname: string; relrowsecurity: boolean }>(
    sql`select relname, relrowsecurity from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'`,
  );
  const rows = (Array.isArray(result) ? result : (result as { rows: unknown[] }).rows) as {
    relname: string;
    relrowsecurity: boolean;
  }[];
  const tables = Object.values(schema).map((t) => getTableName(t));
  for (const name of tables) {
    expect(rows.find((r) => r.relname === name), name).toMatchObject({ relrowsecurity: true });
  }
});
