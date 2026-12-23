/**
 * The queue of answers whose verdict a learner disagrees with, for a review by hand.
 *
 *   npm run trainer:reports                          # list open reports
 *   npm run trainer:reports -- close <id,id> fixed   # close after adding the answer to the bank (or: dismissed)
 */
import "dotenv/config";
import { createDb } from "../src/lib/db/client";
import { closeAttemptReports, listOpenAttemptReports } from "../src/modules/translation-tenses/reports";

const db = await createDb(process.env.DATABASE_URL ?? "pglite://./.data/pglite");
const [cmd, ids, status] = process.argv.slice(2);

if (cmd === "close" && ids && (status === "fixed" || status === "dismissed")) {
  console.log(`Closed ${await closeAttemptReports(db, ids.split(","), status)} report(s) as ${status}`);
} else {
  const reports = await listOpenAttemptReports(db);
  for (const r of reports) {
    console.log(`${r.attemptId}  ${r.createdAt.toISOString().slice(0, 10)}  ${r.tenseId}`);
    console.log(`  ${r.source}`);
    console.log(`  learner:  ${r.answer}`);
    console.log(`  checker:  ${String(r.feedback?.corrected_answer ?? "")} | ${String(r.feedback?.summary ?? "")}`);
    console.log(`  accepted: ${r.accepted.join(" / ")}`);
  }
  console.log(`${reports.length} open report(s)`);
}
process.exit(0);
