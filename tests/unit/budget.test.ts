import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { Budget } from "../../scripts/lib-budget";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "budget-"));
const file = path.join(dir, "deep", "ledger.json");
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

it("lets through only what fits at the worst case, across runs", () => {
  const first = new Budget(file, 10);
  expect(first.fitting([4, 4, 4])).toBe(2);
  first.add({ id: "a", kind: "generate", worstUsd: 8 });
  expect(first.fitting([4])).toBe(0);

  // Another run sees the open batch at its worst case, then at its real cost.
  const second = new Budget(file, 10);
  expect(second.committed).toBe(8);
  second.settle("a", 3);
  expect(second.left).toBe(7);
  expect(new Budget(file, 10).fitting([4, 4])).toBe(1);
});
