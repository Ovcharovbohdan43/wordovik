import { arpabetToIpa } from "./ipa";
import { lemmaCandidates } from "./lemma";

const lemmas = (w: string) => lemmaCandidates(w).map((c) => c.lemma);

it.each([
  ["went", "go"], ["children", "child"], ["stopped", "stop"], ["making", "make"], ["tried", "try"], ["stories", "story"],
  ["boxes", "box"], ["happier", "happy"], ["biggest", "big"], ["better", "good"], ["don't", "do"], ["can't", "can"],
  ["won't", "will"], ["we'll", "we"], ["station's", "station"], ["Isn\u2019t", "be"], ["lives", "life"], ["lives", "live"],
  ["cats", "cat"], ["goes", "go"], ["i'm", "I"], ["used", "use"],
])("%s may come from %s", (form, lemma) => {
  expect(lemmas(form)).toContain(lemma);
});

it("puts the likeliest base first", () => {
  expect(lemmas("saw")[0]).toBe("see");
  expect(lemmas("left").slice(0, 2)).toEqual(["leave", "left"]);
  expect(lemmas("meeting")[0]).toBe("meeting");
});

it("does not cut endings off words that only look like forms", () => {
  expect(lemmas("glass")).toEqual(["glass"]);
  expect(lemmas("his")).toEqual(["his"]);
  expect(lemmas("bus")).toEqual(["bus"]);
  // "even" would have to be a verb here, and the dictionary only has the adverb.
  expect(lemmaCandidates("evening").find((c) => c.lemma === "even")?.pos).toEqual(["verb"]);
});

it.each([
  ["W AO1 T ER0", "ˈwɔːtər"], ["K AE1 T", "kæt"], ["AH0 B AW1 T", "əˈbaʊt"], ["EH0 K S P L OW1 ZH AH0 N", "ekˈsploʊʒən"],
  ["S IH1 NG ER0", "ˈsɪŋər"], ["HH AE1 P IY0", "ˈhæpi"],
])("turns %s into %s", (arpabet, ipa) => {
  expect(arpabetToIpa(arpabet)).toBe(ipa);
});

it("refuses unknown sounds", () => {
  expect(() => arpabetToIpa("Q1")).toThrow("Unknown sound");
});
