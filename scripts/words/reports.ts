/**
 * The queue of learners' reports about word cards, for fixing cards by hand.
 *
 *   npm run words:reports                          # list open reports with the card as it is now
 *   npm run words:reports -- close <id,id> fixed   # close after fixing (or: dismissed)
 */
import "dotenv/config";
import { createDb } from "../../src/lib/db/client";
import { closeWordReports, listOpenWordReports } from "../../src/modules/words/reports";

const db = await createDb(process.env.DATABASE_URL ?? "pglite://./.data/pglite");
const [cmd, ids, status] = process.argv.slice(2);

if (cmd === "close" && ids && (status === "fixed" || status === "dismissed")) {
  console.log(`Closed ${await closeWordReports(db, ids.split(","), status)} report(s) as ${status}`);
} else {
  const reports = await listOpenWordReports(db);
  for (const r of reports) {
    console.log(`${r.id}  ${r.createdAt.toISOString().slice(0, 10)}  ${r.locale}  ${r.reason}`);
    console.log(`  ${r.lemma} (${r.pos}) | ${r.example}`);
    console.log(`  now: ${r.translations?.join(" / ") ?? "no translation"} | ${r.exampleTranslation ?? ""}`);
    if (r.comment) console.log(`  comment: ${r.comment}`);
  }
  console.log(`${reports.length} open report(s)`);
}
process.exit(0);
