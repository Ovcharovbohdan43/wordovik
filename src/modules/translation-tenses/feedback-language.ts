import { isWrittenIn } from "@/i18n/written-in";
import type { Locale } from "@/i18n/locales";
import { getTense } from "@/modules/tenses/tenses";
import type { AnswerError, CheckResult, ErrorType } from "./schema";

type Explain = (e: { wrong: string; right: string; tense: string | null }) => string;

/** Ready explanations, used when the model wrote its own in the wrong language. */
const EXPLANATIONS: Record<Locale, Record<ErrorType, Explain>> = {
  ru: {
    wrong_tense: ({ right, tense }) => `Здесь нужно другое время${tense ? `: ${tense}` : ""}. Правильная форма: «${right}».`,
    auxiliary: ({ right }) => `Ошибка во вспомогательном глаголе. Нужно так: «${right}».`,
    verb_form: ({ wrong, right }) => `Неверная форма глагола: вместо «${wrong}» нужно «${right}».`,
    word_order: ({ right }) => `Нарушен порядок слов. Правильный порядок: «${right}».`,
    agreement: ({ wrong, right }) => `Глагол не согласован с подлежащим: вместо «${wrong}» нужно «${right}».`,
    article: ({ right }) => `Ошибка в артикле. Правильно: «${right}».`,
    preposition: ({ wrong, right }) => `Неверный предлог: вместо «${wrong}» нужно «${right}».`,
    vocabulary: ({ wrong, right }) => `Слово «${wrong}» здесь не подходит по смыслу. Нужно «${right}».`,
    spelling: ({ wrong, right }) => `Ошибка в написании: вместо «${wrong}» нужно «${right}».`,
    missing_word: ({ right }) => `В предложении не хватает слова. Нужно: «${right}».`,
    extra_word: ({ wrong }) => `Здесь есть лишнее слово: «${wrong}».`,
    other: ({ wrong, right }) => `Вместо «${wrong}» нужно «${right}».`,
  },
  uk: {
    wrong_tense: ({ right, tense }) => `Тут потрібен інший час${tense ? `: ${tense}` : ""}. Правильна форма: «${right}».`,
    auxiliary: ({ right }) => `Помилка в допоміжному дієслові. Потрібно так: «${right}».`,
    verb_form: ({ wrong, right }) => `Неправильна форма дієслова: замість «${wrong}» потрібно «${right}».`,
    word_order: ({ right }) => `Порушено порядок слів. Правильний порядок: «${right}».`,
    agreement: ({ wrong, right }) => `Дієслово не узгоджене з підметом: замість «${wrong}» потрібно «${right}».`,
    article: ({ right }) => `Помилка в артиклі. Правильно: «${right}».`,
    preposition: ({ wrong, right }) => `Неправильний прийменник: замість «${wrong}» потрібно «${right}».`,
    vocabulary: ({ wrong, right }) => `Слово «${wrong}» тут не підходить за змістом. Потрібно «${right}».`,
    spelling: ({ wrong, right }) => `Помилка в написанні: замість «${wrong}» потрібно «${right}».`,
    missing_word: ({ right }) => `У реченні бракує слова. Потрібно: «${right}».`,
    extra_word: ({ wrong }) => `Тут є зайве слово: «${wrong}».`,
    other: ({ wrong, right }) => `Замість «${wrong}» потрібно «${right}».`,
  },
};

const explain = (e: AnswerError, locale: Locale) =>
  EXPLANATIONS[locale][e.type]({ wrong: e.fragment, right: e.correct_form, tense: e.rule_tense && getTense(e.rule_tense).name });

/**
 * Feedback with every text in the learner's language. A text in another language is replaced by a ready
 * one, without a second request; the summary is simply left out, the list of mistakes says the same.
 */
export function inLearnersLanguage(feedback: CheckResult, locale: Locale): CheckResult {
  return {
    ...feedback,
    summary: isWrittenIn(feedback.summary, locale) ? feedback.summary : "",
    errors: feedback.errors.map((e) => (isWrittenIn(e.explanation, locale) ? e : { ...e, explanation: explain(e, locale) })),
  };
}
