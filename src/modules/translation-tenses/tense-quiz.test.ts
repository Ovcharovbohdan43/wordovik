import { TENSE_IDS } from "@/modules/tenses/tenses";
import { tenseOptions } from "./tense-quiz";

it("always offers four different tenses with the right one among them", () => {
  for (const id of TENSE_IDS) {
    for (const r of [0, 0.5, 0.99]) {
      const ids = tenseOptions(id, () => r).map((t) => t.id);
      expect(new Set(ids).size).toBe(4);
      expect(ids).toContain(id);
    }
  }
});

it("prefers tenses of the same time as distractors", () => {
  const groups = tenseOptions("past_perfect", () => 0).map((t) => t.group);
  expect(groups.filter((g) => g === "past")).toHaveLength(4);
});
