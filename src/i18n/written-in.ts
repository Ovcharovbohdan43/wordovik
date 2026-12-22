import type { Locale } from "./locales";

/** Letters that only one of the two alphabets has, and endings that only one of the languages uses. */
const MARKS: Record<Locale, RegExp> = {
  ru: /[ыэъё]|(ени[еяю]|ани[еяю]|ость|[ая]я|[оеи]е|[^т]шь|[уеия]тся)$/,
  uk: /[іїєґ]|(ення|ання)$/,
};

/** Frequent words that are spelled this way in one language only: short texts may have no telling letters. */
const WORDS: Record<Locale, ReadonlySet<string>> = {
  ru: new Set(
    ("и или как если что чтобы когда только нужно нужен нужна надо можно нельзя есть нет он она они его ему ее их это " +
      "этот эта вместо после здесь также тоже ответ ответе ответа предложение предложении предложения время времени глагол " +
      "глагола пропущен верно неверно ошибка ошибки ошибок действие действия где лучше хорошо сейчас следует используйте " +
      "используется перевод перевели грамматика грамматическая неделя неделю дней").split(" "),
  ),
  uk: new Set(
    ("і й та або як якщо що щоб коли лише треба потрібно потрібен можна є немає він вона вони його її їх це цей ця " +
      "замість після також теж відповідь відповіді речення часу дієслово дієслова пропущений помилка помилки помилок дія " +
      "дії де краще добре зараз слід використовуйте використовується переклад переклали граматика граматична тиждень днів").split(" "),
  ),
};

const other = (locale: Locale): Locale => (locale === "ru" ? "uk" : "ru");

/** Quoted words are examples and may be in any language: «обідають» in an explanation says nothing about it. */
const QUOTED = /«[^»]*»|“[^”]*”|„[^“”]*[“”]|"[^"]*"/g;

/** A Ukrainian sentence this long practically always has і, ї or є; Russian has no such letter. */
const TELLING_LENGTH = 40;

/** How many words of the text belong to this language only. */
function evidence(text: string, locale: Locale): number {
  const words = text.toLowerCase().match(/[\u0400-\u04ff'’]+/g) ?? [];
  return words.filter((w) => MARKS[locale].test(w) || WORDS[locale].has(w)).length;
}

/**
 * True when an explanation is written in this language. Models sometimes answer a Ukrainian learner in
 * Russian whatever the prompt says, so every generated text goes through here before anyone sees it.
 */
export function isWrittenIn(text: string, locale: Locale): boolean {
  const own = text.replace(QUOTED, " ");
  const letters = own.match(/[\u0400-\u04ff]/g)?.length ?? 0;
  // Nothing but quotes and English terms ("Past Simple") is fine; an English explanation is not.
  if (letters === 0) return (own.match(/[a-z]+/gi)?.length ?? 0) <= 4;
  const right = evidence(own, locale);
  const wrong = evidence(own, other(locale));
  // No evidence at all: a few words that both languages share.
  return right > wrong * 2 || (wrong === 0 && (locale === "ru" || letters < TELLING_LENGTH));
}
