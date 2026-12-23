import { matchesAccepted, normalizeAnswer } from "./normalize";

describe("normalizeAnswer", () => {
  it("ignores case, spacing and final punctuation", () => {
    expect(normalizeAnswer("  I   Have already READ this book. ")).toBe("i have already read this book");
  });

  it("unifies typographic apostrophes and expands unambiguous contractions", () => {
    expect(normalizeAnswer("I’ve done it")).toBe("i have done it");
    expect(normalizeAnswer("She doesn't know")).toBe("she does not know");
    expect(normalizeAnswer("I won't go")).toBe("i will not go");
    expect(normalizeAnswer("I can't")).toBe("i cannot");
    expect(normalizeAnswer("I can not")).toBe("i cannot");
    expect(normalizeAnswer("I'm here, they're there, we'll see")).toBe("i am here they are there we will see");
  });

  it("keeps ambiguous 's and 'd for the AI checker", () => {
    expect(normalizeAnswer("He's gone")).toBe("he's gone");
    expect(normalizeAnswer("I'd left")).toBe("i'd left");
  });

  it("drops commas and quotes", () => {
    expect(normalizeAnswer('When he called, I was "busy"!')).toBe("when he called i was busy");
  });
});

describe("matchesAccepted", () => {
  const accepted = ["I have already read this book.", "I've already read this book."];

  it("matches equivalent forms", () => {
    expect(matchesAccepted("i've already read this book", accepted)).toBe(true);
    expect(matchesAccepted("I have already read this book", accepted)).toBe(true);
  });

  it("rejects different grammar", () => {
    expect(matchesAccepted("I already read this book", accepted)).toBe(false);
  });

  it("reads 's and 'd in every way that fits", () => {
    const known = ["She has been working here for two years.", "It is raining.", "I had already left.", "I would like some tea.", "What has he done?"];
    for (const a of ["She's been working here for two years", "It's raining", "I'd already left.", "I'd like some tea", "What's he done?"]) expect(matchesAccepted(a, known)).toBe(true);
  });

  it("does not take a short form for the main verb have, or a known short form for anything", () => {
    expect(matchesAccepted("She's a car", ["She has a car."])).toBe(false);
    expect(matchesAccepted("She's to go", ["She has to go."])).toBe(false);
    expect(matchesAccepted("They'd lunch at noon", ["They had lunch at noon."])).toBe(false);
    expect(matchesAccepted("He is been there", ["He's been there."])).toBe(false);
  });

  it("rejects empty answers", () => {
    expect(matchesAccepted("  . ", accepted)).toBe(false);
  });
});
