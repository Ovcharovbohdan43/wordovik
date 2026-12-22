import "dotenv/config";
import { readFile } from "node:fs/promises";
import { pendingMigrations, type JournalEntry } from "./lib-migrations";

/**
 * Runs before `next dev`. A networked database does not migrate itself, and a missing table shows up
 * only as a 500 on some page. Read-only: reports pending migrations, never applies them.
 */
async function main() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/^postgres(ql)?:/.test(url)) return; // PGlite migrates on open.
  const { default: postgres } = await import("postgres");
  const client = postgres(url, { max: 1, prepare: false, connect_timeout: 8, onnotice: () => {} });
  let last: number | null = null;
  try {
    const [table] = await client`select to_regclass('drizzle.__drizzle_migrations') is not null as exists`;
    if (table?.exists) {
      const [row] = await client`select max(created_at) as at from drizzle.__drizzle_migrations`;
      last = row?.at == null ? null : Number(row.at);
    }
  } catch (err) {
    console.warn(`Migrations were not checked: the database is unreachable (${(err as { code?: string }).code ?? "error"}).`);
    return;
  } finally {
    await client.end({ timeout: 2 }).catch(() => {});
  }
  const journal = JSON.parse(await readFile("drizzle/meta/_journal.json", "utf8")) as { entries: JournalEntry[] };
  const pending = pendingMigrations(journal.entries, last);
  if (pending.length === 0) return;
  console.error(`\nThe database is missing migrations: ${pending.join(", ")}\nApply them with: npm run db:migrate\n`);
  process.exitCode = 1;
}

await main();
