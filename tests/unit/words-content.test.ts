import { z } from "zod";
import demo from "@/content/words/demo.json";
import { loadWordLists } from "@/content/words";
import { WORD_LEVELS } from "@/modules/words/levels";
import { wordId, WordListItemSchema } from "@/modules/words/list";

it("word lists are valid, unique, ready to teach and cover every level", async () => {
  const items = await loadWordLists();
  expect(new Set(items.map((i) => wordId(i.lemma, i.pos))).size).toBe(items.length);
  for (const level of WORD_LEVELS) {
    expect(items.filter((i) => i.level === level).length, level).toBeGreaterThanOrEqual(1000);
  }
  for (const i of items) {
    expect(i.lemma, i.lemma).toMatch(/^[A-Za-z]([A-Za-z' -]*[A-Za-z])?$/);
    expect(i.example, i.lemma).toBeTruthy();
     
    expect(i.example, i.lemma).not.toMatch(/[\u2013\u2014\u0000-\u001f]/);
  }
});

it("demo list is valid", () => {
  expect(() => z.array(WordListItemSchema).parse(demo)).not.toThrow();
});

it("a missing directory yields an empty list", async () => {
  expect(await loadWordLists("/definitely/missing")).toEqual([]);
});
