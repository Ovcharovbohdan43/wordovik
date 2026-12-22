import type { Locale } from "@/i18n/locales";
import { matchesAccepted } from "./normalize";

export interface Hints {
  /** Word of the sentence that points to the tense, as it stands there; null if there is none. */
  marker: string | null;
  /** First words of a right answer. */
  start: string;
}

const W = "[\\p{L}']+";
/** Time words of both languages, the most telling first. */
const MARKERS: Record<Locale, string[]> = {
  ru: [
    "(?:завтра|вчера) в это(?: же)? время", "к тому времени", "к тому моменту", `к концу ${W}`, "к \\d{4} году", "в это(?: же)? время", "в тот момент",
    "прямо сейчас", "только что", "ещё ни разу", "ещё никогда", "ещё не", "никогда(?: раньше)? не", "когда-нибудь", "когда-либо",
    `с сам(?:ого|ой) ${W}`, `(?:уже )?(?:\\d+|${W}) (?:лет|года?|месяц(?:а|ев)?|недел[иью]|дн(?:я|ей)|час(?:а|ов)?|минут[ыу]?) назад`,
    `в прошл${W} ${W}`, `на прошлой неделе`, `прошл${W} ${W}`, `в следующ${W} ${W}`, "на следующей неделе",
    "(?:в|с) \\d{4} год[ау]", `(?:весь|всю|всё) (?:${W} )?(?:день|вечер|утро|месяц|год|ночь|неделю|зиму|лето)`, "позавчера", "вчера", "послезавтра", "завтра", "на этой неделе", "в этом месяце", "сейчас",
    `кажд${W} ${W}`, `по ${W}(?:ам|ям)`, "обычно", "всегда", "часто", "иногда", "редко", "скоро", "сегодня вечером", "сегодня", "до этого", "прежде чем", "уже", "пока", "смотри", "посмотри", "слушай", "тише",
  ],
  uk: [
    "(?:завтра|вчора|учора) (?:в|у) цей(?: же| самий)? час", "на той час", "до того часу", "на той момент", "до того моменту", `до кінця ${W}`, "до \\d{4} року", "(?:в|у) цей(?: же| самий)? час", "(?:в|у) той момент",
    "просто зараз", "щойно", "ще жодного разу", "ще ніколи", "ще не", "ніколи(?: раніше)? не", "коли-небудь", "будь-коли",
    `(?:з|від) сам(?:ого|ої) ${W}`, `(?:вже )?(?:\\d+|${W}) (?:років|рок[иу]|місяц(?:і|ів|я)|тиж(?:ні|нів|день)|дн(?:і|ів)|годин[иу]?|хвилин[иу]?) тому`,
    `минул${W} ${W}`, "торік", `наступн${W} ${W}`, "(?:в|у|з) \\d{4} ро(?:ці|ку)", `(?:увесь|весь|усю|всю) (?:${W} )?(?:день|вечір|ранок|місяць|рік|ніч|тиждень|зиму|осінь)`, "позавчора", "вчора", "учора", "післязавтра", "завтра", "цього тижня", "цього місяця", "зараз",
    `кожн${W} ${W}`, `щодня|щотижня|щороку|щоранку`, "зазвичай", "завжди", "часто", "іноді", "інколи", "рідко", "незабаром", "скоро", "сьогодні ввечері", "сьогодні", "до цього", "перш ніж", "вже", "уже", "поки", "дивись", "подивись", "слухай", "тихіше",
  ],
};
const COMPILED = Object.fromEntries(
  Object.entries(MARKERS).map(([locale, list]) => [locale, list.map((m) => new RegExp(`(?<![\\p{L}'-])(?:${m})(?![\\p{L}'-])`, "iu"))]),
) as Record<Locale, RegExp[]>;

export function findMarker(text: string, locale: Locale): string | null {
  for (const re of COMPILED[locale]) {
    const m = re.exec(text);
    if (m) return m[0];
  }
  return null;
}

/** An answer that opens with the time says nothing about the grammar. */
const OPENS_WITH_TIME = /^(yesterday|tomorrow|today|now|last|next|this|at|in|on|by|for|when|while|before|after|every|usually|two|three|\d)\b/i;

/** The first third of the answer, without giving away the whole of a short one. */
export function answerStart(accepted: readonly string[]): string {
  const words = (accepted.find((a) => !OPENS_WITH_TIME.test(a)) ?? accepted[0] ?? "").split(/\s+/);
  return words.slice(0, words.length <= 3 ? 1 : words.length <= 6 ? 2 : 3).join(" ").replace(/[.,!?]$/, "");
}

/** Whether a corrected sentence matches the correction or any known right answer. */
export const isFixed = (text: string, corrected: string, accepted: readonly string[]) => matchesAccepted(text, [corrected, ...accepted]);
