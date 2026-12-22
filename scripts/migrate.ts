import "dotenv/config";
import path from "node:path";
import { isPgliteUrl, createPgliteDb } from "../src/lib/db/client";

const url = process.env.DATABASE_URL ?? "pglite://./.data/pglite";

async function main() {
  // Vercel previews may share the production DATABASE_URL: only a production deploy may change the schema.
  if (process.argv.includes("--deploy") && process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") {
    console.log(`Migrations skipped for a ${process.env.VERCEL_ENV} deploy`);
    return;
  }
  if (isPgliteUrl(url)) {
    await createPgliteDb(url); // migrates on open
  } else {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    // prepare: false: transaction pooler (Supabase :6543, pgbouncer) has no prepared statements.
    const client = postgres(url, { max: 1, prepare: false });
    await migrate(drizzle(client), { migrationsFolder: path.join(process.cwd(), "drizzle") });
    await client.end();
  }
  console.log("Migrations applied");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
