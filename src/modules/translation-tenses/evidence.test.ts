import { readEvidence, type AnswerEvent } from "./evidence";

const answer = (over: Partial<AnswerEvent>): AnswerEvent => ({
  exerciseId: "e",
  tenseId: "past_simple",
  isCorrect: false,
  createdAt: new Date(0),
  usedTense: "past_simple",
  errors: [],
  ...over,
});
const err = (type: string, wrong: string, right: string) => ({ type, wrong, right });

it("does not blame the tense for an article or a preposition", () => {
  const e = readEvidence(answer({ errors: [err("article", "Children", "The children"), err("preposition", "at summer", "in the summer")] }));
  expect(e.tense).toBe(true);
  expect(e.words).toBe(true);
  expect([...e.failed]).toEqual([["article", ["the"]], ["preposition", ["in"]]]);
});

it("sees a lost verb behind a missing word", () => {
  const e = readEvidence(answer({ usedTense: null, errors: [err("missing_word", "I late", "I was late")] }));
  expect(e.tense).toBe(false);
  expect(e.failed.has("auxiliary")).toBe(true);
});

it("treats left out details of the sentence as words, not grammar", () => {
  const e = readEvidence(answer({ errors: [err("missing_word", "Ann forgot her keys", "yesterday evening")] }));
  expect(e).toMatchObject({ tense: true, words: false });
  expect(e.failed.size).toBe(0);
  expect(readEvidence(answer({ errors: [err("missing_word", "wrote letter", "a letter")] })).failed.get("article")).toEqual(["a"]);
  expect(readEvidence(answer({ errors: [err("missing_word", "wait bus", "for bus")] })).failed.get("preposition")).toEqual(["for"]);
});

it("notices a mixed-up tense in the answer and in the guess", () => {
  expect(readEvidence(answer({ usedTense: "present_perfect", errors: [err("wrong_tense", "has gone", "went")] }))).toMatchObject({ tense: false, confusedWith: "present_perfect" });
  expect(readEvidence(answer({ isCorrect: true, guessedTense: "past_continuous" }))).toMatchObject({ tense: false, confusedWith: "past_continuous" });
});

it("trusts a right answer less when the tense was shown, and says nothing without data", () => {
  expect(readEvidence(answer({ isCorrect: true })).tenseWeight).toBe(1);
  expect(readEvidence(answer({ isCorrect: true, hinted: true })).tenseWeight).toBeLessThan(1);
  expect(readEvidence(answer({ usedTense: null, errors: [err("vocabulary", "x", "y")] }))).toMatchObject({ tense: null, words: false });
});

it("takes giving up as a weak sign about the tense and as no sign about words and details", () => {
  expect(readEvidence(answer({ usedTense: null, gaveUp: true }))).toMatchObject({ tense: false, tenseWeight: 0.6, blank: true });
  expect(readEvidence(answer({})).blank).toBe(false);
});
