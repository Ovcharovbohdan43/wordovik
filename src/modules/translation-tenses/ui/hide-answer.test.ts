import { hideWords, markMissed, markWrong } from "./hide-answer";

it("blanks out the right words, whole words only", () => {
  expect(hideWords("Вместо «come» нужно «came». Это V2: Came, а не became.", ["came"])).toBe("Вместо «come» нужно «___». Это V2: ___, а не became.");
  expect(hideWords("Нужно: I have come.", ["have", "I have come."])).toBe("Нужно: ___.");
  expect(hideWords("Нужен артикль a.", ["a"])).toBe("Нужен артикль a.");
});

it("marks the quoted fragments in the answer", () => {
  expect(markWrong("I come yesterday", ["Come"])).toEqual([
    { text: "I ", wrong: false },
    { text: "come", wrong: true },
    { text: " yesterday", wrong: false },
  ]);
  expect(markWrong("I came", ["missing"])).toEqual([{ text: "I came", wrong: false }]);
});

it("marks what was missing in the answer", () => {
  const missed = (answer: string, right: string) => markMissed(answer, right).filter((p) => p.missed).map((p) => p.text);
  expect(missed("I go there tomorrow", "I will go there tomorrow.")).toEqual(["will"]);
  expect(missed("She work here since two years", "She has been working here for two years.")).toEqual(["has been working", "for"]);
  expect(missed("i'll call you", "I will call you.")).toEqual([]);
  expect(missed("He's left", "He has already left.")).toEqual(["already"]);
  expect(missed("the dog the cat", "The cat")).toEqual([]);
  expect(missed("I never have been", "I have never been.")).toHaveLength(1);
  expect(markMissed("I come", "I came.").map((p) => p.text).join("")).toBe("I came.");
});
