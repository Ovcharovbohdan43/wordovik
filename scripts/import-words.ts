/**
 * Imports src/content/words/*.json into the database (idempotent upsert).
 *
 *   npm run words:import                 # add and update words
 *   npm run words:import -- --prune      # also delete list words that are no longer in the files
 *                                        # (learners lose progress on those words; their own words stay)
 */
import "dotenv/config";
import { createDb } from "../src/lib/db/client";
import { loadWordLists } from "../src/content/words";
import { importWords, pruneWords } from "../src/modules/words/list";

const db = await createDb(process.env.DATABASE_URL ?? "pglite://./.data/pglite");
const items = await loadWordLists();
const n = await importWords(db, items);
console.log(`Imported ${n} words`);
const stale = await pruneWords(db, items, { dryRun: !process.argv.includes("--prune") });
if (stale.length) {
  const verb = process.argv.includes("--prune") ? "Removed" : "Not in the files any more (rerun with --prune to delete)";
  console.log(`${verb}: ${stale.length}: ${stale.slice(0, 40).join(", ")}${stale.length > 40 ? ", ..." : ""}`);
}
process.exit(0);
