import { getLevelItem } from "./items";
import { LEVEL_TEST_LENGTH, nextItem, SECTION_LENGTH, type Step } from "./plan";

it("plays two talks in the listening part, each followed by its three questions", () => {
  expect(SECTION_LENGTH.listening).toBe(10);
  expect(LEVEL_TEST_LENGTH).toBe(36);
  const steps: Step[] = [];
  for (let i = nextItem(steps, new Set(), () => 0); i; i = nextItem(steps, new Set(), () => 0)) steps.push({ item: i, score: Number("abc".indexOf(i.level[0]!.toLowerCase()) < 2) });
  const talks = steps.filter((s) => s.item.pool === "talk").map((s) => s.item);
  expect(talks).toHaveLength(6);
  expect(new Set(talks.map((i) => i.group)).size).toBe(2);
  expect(new Set(talks.slice(0, 3).map((i) => i.group)).size).toBe(1);
  expect(new Set(steps.map((s) => s.item.id)).size).toBe(steps.length);
  // They fit the learner: B2 is known, C1 is not.
  for (const i of talks) expect(["B2", "C1"]).toContain(i.level);
});

it("leaves the rest out when the learner cannot listen", () => {
  const talk = getLevelItem("t-b1-1-1")!;
  const next = nextItem([{ item: talk, skipped: true }], new Set(), () => 0)!;
  expect(next.group).not.toBe(talk.group);
});
