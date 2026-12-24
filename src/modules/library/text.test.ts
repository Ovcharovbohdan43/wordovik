import { countWords, prepareCues, splitSentences, tokenize, wordKey } from "./text";

const words = (s: string) => tokenize(s).filter((t) => t.word).map((t) => t.text);

it("finds words with apostrophes and hyphens and leaves the rest as it is", () => {
  const text = "Don\u2019t touch the station's X-ray (it's 6,000 years old)!";
  expect(words(text)).toEqual(["Don\u2019t", "touch", "the", "station's", "X-ray", "it's", "years", "old"]);
  expect(tokenize(text).map((t) => t.text).join("")).toBe(text);
  expect(wordKey("Don\u2019t")).toBe("don't");
  expect(countWords("One, two... three -- four")).toBe(4);
});

it("splits text into sentences without losing a character, and not after Dr.", () => {
  const text = "Is it true? Dr. Dan Evans says so. \"Yes,\" he said.";
  const sentences = splitSentences(text);
  expect(sentences.map((s) => s.trim())).toEqual(["Is it true?", "Dr. Dan Evans says so.", "\"Yes,\" he said."]);
  expect(sentences.join("")).toBe(text);
});

it("knows the full sentence behind every piece of a subtitle", () => {
  const { cues, sentences } = prepareCues([
    { start: 0, end: 1, text: "A star that is larger" },
    { start: 1, end: 2, text: "than our Sun. These stars" },
    { start: 2, end: 3, text: "burn up. Why?" },
  ]);
  expect(sentences).toEqual(["A star that is larger than our Sun.", "These stars burn up.", "Why?"]);
  expect(cues.map((c) => c.parts.map((p) => [p.text.trim(), p.sentence]))).toEqual([
    [["A star that is larger", 0]],
    [["than our Sun.", 0], ["These stars", 1]],
    [["burn up.", 1], ["Why?", 2]],
  ]);
  expect(cues[1]!.parts.map((p) => p.text).join("")).toBe("than our Sun. These stars");
  expect(prepareCues([])).toEqual({ cues: [], sentences: [] });
});
