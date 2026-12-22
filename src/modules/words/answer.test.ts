import { describe, expect, it } from "vitest";
import { checkTyped, editDistance } from "./answer";

describe("checkTyped", () => {
  it("accepts the word regardless of case, spacing, articles and 'to'", () => {
    expect(checkTyped("  Apple ", "apple")).toBe("correct");
    expect(checkTyped("to run", "run")).toBe("correct");
    expect(checkTyped("an apple", "apple")).toBe("correct");
    expect(checkTyped("t shirt", "T-shirt")).toBe("correct");
    expect(checkTyped("tshirt", "T-shirt")).toBe("correct");
    expect(checkTyped("dont", "don't")).toBe("typo");
    expect(checkTyped("Monday", "Monday")).toBe("correct");
  });

  it("forgives one slip in longer words only", () => {
    expect(checkTyped("beautifull", "beautiful")).toBe("typo");
    expect(checkTyped("recieve", "receive")).toBe("wrong");
    expect(checkTyped("houze", "house")).toBe("typo");
    expect(checkTyped("cot", "cat")).toBe("wrong");
    expect(checkTyped("", "cat")).toBe("wrong");
    expect(checkTyped("dog", "house")).toBe("wrong");
  });
});

describe("editDistance", () => {
  it("counts edits and stops early past the limit", () => {
    expect(editDistance("kitten", "sitting", 5)).toBe(3);
    expect(editDistance("abc", "abc")).toBe(0);
    expect(editDistance("a", "abcdef", 2)).toBe(3);
    expect(editDistance("abcdef", "uvwxyz", 1)).toBe(2);
  });
});
