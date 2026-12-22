import { LOCALES } from "@/i18n/locales";
import { isWrittenIn } from "@/i18n/written-in";
import { inLearnersLanguage } from "./feedback-language";
import { ERROR_TYPES, type CheckResult } from "./schema";

const feedback = (explanation: string, summary: string): CheckResult => ({
  is_correct: false,
  used_tense: null,
  corrected_answer: "x",
  summary,
  errors: ERROR_TYPES.map((type) => ({ type, fragment: "go", correct_form: "went", explanation, rule_tense: "past_simple", rule_section: null })),
});

it("has a ready explanation for every kind of mistake in both languages", () => {
  for (const locale of LOCALES) {
    const foreign = locale === "uk" ? "Здесь вы допустили ошибку." : "Тут ви припустилися помилки.";
    const out = inLearnersLanguage(feedback(foreign, foreign), locale);
    expect(out.summary).toBe("");
    for (const e of out.errors) {
      expect(e.explanation).toMatch(/«(go|went)»/);
      expect([e.type, isWrittenIn(e.explanation, locale)]).toEqual([e.type, true]);
    }
    expect(out.errors[0]!.explanation).toContain("Past Simple");
  }
});

it("keeps explanations that are in the right language", () => {
  const good = feedback("Тут потрібен минулий час.", "Є помилка в часі.");
  expect(inLearnersLanguage(good, "uk")).toEqual(good);
});
