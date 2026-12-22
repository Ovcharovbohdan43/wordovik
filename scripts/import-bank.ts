/**
 * Imports the demo bank and every file in src/content/bank/generated into DATABASE_URL.
 * Idempotent (deterministic ids). With a PGlite file DB, stop the dev server first.
 */
import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import { createDb } from "../src/lib/db/client";
import { BankFileSchema, importBank } from "../src/modules/translation-tenses/bank";

async function main() {
  const db = await createDb(process.env.DATABASE_URL ?? "pglite://./.data/pglite");
  const dir = path.join(process.cwd(), "src/content/bank");
  const demo = BankFileSchema.parse(JSON.parse(await fs.readFile(path.join(dir, "demo.json"), "utf-8")));
  let total = await importBank(db, demo, "manual");
  const generatedDir = path.join(dir, "generated");
  for (const file of (await fs.readdir(generatedDir)).filter((f) => f.endsWith(".json"))) {
    const items = BankFileSchema.parse(JSON.parse(await fs.readFile(path.join(generatedDir, file), "utf-8")));
    total += await importBank(db, items, "ai");
    console.log(`${file}: ${items.length}`);
  }
  console.log(`Imported ${total} exercises`);
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
