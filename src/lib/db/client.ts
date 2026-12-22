import { mkdir } from "node:fs/promises";
import path from "node:path";
import type { Logger } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { schema } from "./schema";

export type Schema = typeof schema;
/** Driver-agnostic database handle: PGlite locally/tests, postgres-js in production. */
export type Db = PgDatabase<PgQueryResultHKT, Schema>;

const MIGRATIONS_FOLDER = path.join(process.cwd(), "drizzle");

export function isPgliteUrl(url: string): boolean {
  return url.startsWith("pglite://");
}

/** Embedded Postgres (WASM). `pglite://memory` is in-memory, otherwise a data directory. */
export async function createPgliteDb(url = "pglite://memory", options: { logger?: Logger } = {}): Promise<Db> {
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  const target = url.slice("pglite://".length);
  if (target !== "memory") await mkdir(path.dirname(path.resolve(target)), { recursive: true });
  const client = target === "memory" ? new PGlite() : new PGlite(path.resolve(target));
  const db = drizzle(client, { schema, logger: options.logger });
  // Embedded DB is single-process, so migrating on open is safe and keeps dev setup at zero steps.
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return db as unknown as Db;
}

/** Networked Postgres. Migrations run separately (`npm run db:migrate`) as a deploy step. */
export async function createPostgresDb(url: string): Promise<Db> {
  const { default: postgres } = await import("postgres");
  const { drizzle } = await import("drizzle-orm/postgres-js");
  // `prepare: false` keeps compatibility with transaction-mode poolers (pgbouncer, Supavisor).
  // `max_pipeline: 1` sends the next query only after the last one is answered: such poolers lose
  // pipelined queries, and a page that runs many at once then waits for ever on its skeleton.
  const client = postgres(url, { max: 10, prepare: false, max_pipeline: 1 });
  return drizzle(client, { schema }) as unknown as Db;
}

export function createDb(url: string): Promise<Db> {
  return isPgliteUrl(url) ? createPgliteDb(url) : createPostgresDb(url);
}
