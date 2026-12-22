import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { auditBank, bankCounts } from "../src/modules/translation-tenses/bank-audit";
import { BankFileSchema } from "../src/modules/translation-tenses/bank";

/** Free and offline: no database, no AI. */
const dir = path.join("src", "content", "bank", "generated");
const files = (await readdir(dir)).filter((f) => f.endsWith(".json"));
const paths = [path.join("src", "content", "bank", "demo.json"), ...files.map((f) => path.join(dir, f))];
const items = (await Promise.all(paths.map(async (f) => BankFileSchema.parse(JSON.parse(await readFile(f, "utf8")))))).flat();
const issues = auditBank(items);
console.table(bankCounts(items));
for (const i of issues) console.log(`${i.problem} [${i.tenseId}] ${i.detail}`);
console.log(`${items.length} sentences, ${issues.length} issues`);
if (issues.length) process.exitCode = 1;
