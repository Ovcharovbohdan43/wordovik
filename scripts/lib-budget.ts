import fs from "node:fs";
import path from "node:path";

/** One paid batch. Until its real cost is known it counts at the worst case. */
export interface LedgerEntry {
  id: string;
  kind: string;
  worstUsd: number;
  usd?: number;
}

/** What was spent on paid batches, kept on disk so that the limit holds across runs. */
export class Budget {
  readonly entries: LedgerEntry[];

  constructor(
    readonly file: string,
    readonly limitUsd: number,
  ) {
    this.entries = fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as LedgerEntry[]) : [];
  }

  get committed() {
    return this.entries.reduce((sum, e) => sum + (e.usd ?? e.worstUsd), 0);
  }

  get left() {
    return this.limitUsd - this.committed;
  }

  /** How many of the requests fit even if every one of them costs the most it can. */
  fitting(worstCosts: readonly number[]): number {
    let sum = 0;
    const over = worstCosts.findIndex((c) => (sum += c) > this.left);
    return over < 0 ? worstCosts.length : over;
  }

  add(entry: LedgerEntry) {
    this.entries.push(entry);
    this.save();
  }

  settle(id: string, usd: number) {
    const entry = this.entries.find((e) => e.id === id);
    if (entry) entry.usd = usd;
    this.save();
  }

  private save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.entries, null, 2));
  }
}
