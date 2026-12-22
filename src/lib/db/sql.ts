import { sql, type SQL } from "drizzle-orm";

/**
 * A timestamp parameter for raw `sql` fragments. Drizzle converts Dates only for typed column
 * comparisons (eq, lte, ...); inside a raw template the Date reaches the driver as is, which PGlite
 * accepts but postgres-js (production) rejects. Always wrap Dates in raw SQL with this.
 */
export function timestamptz(date: Date): SQL {
  return sql`${date.toISOString()}::timestamptz`;
}
