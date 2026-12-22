export interface JournalEntry {
  tag: string;
  when: number;
}

/** Same rule as drizzle's migrator: everything newer than the last applied migration is pending. */
export function pendingMigrations(entries: readonly JournalEntry[], lastAppliedAt: number | null): string[] {
  return entries.filter((e) => lastAppliedAt === null || e.when > lastAppliedAt).map((e) => e.tag);
}
