import { pendingMigrations } from "../../scripts/lib-migrations";

const entries = [
  { tag: "0000_init", when: 10 },
  { tag: "0001_next", when: 20 },
];

it("lists migrations newer than the last applied one", () => {
  expect(pendingMigrations(entries, null)).toEqual(["0000_init", "0001_next"]);
  expect(pendingMigrations(entries, 10)).toEqual(["0001_next"]);
  expect(pendingMigrations(entries, 20)).toEqual([]);
});
