import { LOCALES } from "@/i18n/locales";
import { TENSE_IDS } from "@/modules/tenses/tenses";
import { loadTenseReference } from ".";

describe.each(LOCALES)("reference content (%s)", (locale) => {
  it.each(TENSE_IDS)("%s is complete and valid", async (tenseId) => {
    const ref = await loadTenseReference(locale, tenseId);
    expect(ref.formulas.map((f) => f.kind).sort()).toEqual(["affirmative", "negative", "question"]);
    expect(ref.markers.length).toBeGreaterThanOrEqual(4);
    expect(ref.usage.length).toBeGreaterThanOrEqual(2);
    expect(ref.mistakes.length).toBeGreaterThanOrEqual(2);
    expect(ref.comparison.every((c) => c.tenseId !== tenseId)).toBe(true);
    expect(JSON.stringify(ref)).not.toMatch(/[\u2013\u2014]/);
  });
});

it("uk pages are written in Ukrainian, ru pages in Russian", async () => {
  for (const tenseId of TENSE_IDS) {
    const uk = JSON.stringify(await loadTenseReference("uk", tenseId));
    const ru = JSON.stringify(await loadTenseReference("ru", tenseId));
    expect(uk, tenseId).toMatch(/[іїєґ]/);
    expect(ru, tenseId).toMatch(/[ыэъё]/);
    expect(ru, tenseId).not.toMatch(/[іїєґ]/);
  }
});
