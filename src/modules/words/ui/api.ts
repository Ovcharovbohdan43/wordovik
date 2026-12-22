import { request } from "@/lib/api-client";
import type { Locale } from "@/i18n/locales";
import type { WordLevel } from "../levels";
import type { MyWord, QuizDirection, ReviewResult, WordReportReason, WordSessionData } from "../types";

export function fetchWordSession(locale: Locale, more = false) {
  return request<WordSessionData>(`/api/words/session?${new URLSearchParams(more ? { locale, more: "1" } : { locale })}`);
}

export function submitWordReview(wordId: string, correct: boolean, direction: QuizDirection) {
  return request<ReviewResult>("/api/words/review", { method: "POST", body: JSON.stringify({ wordId, correct, direction }) });
}

export function saveWordLevel(level: WordLevel) {
  return request<{ level: WordLevel }>("/api/words/level", { method: "POST", body: JSON.stringify({ level }) });
}

export function fetchMyWords(locale: Locale) {
  return request<MyWord[]>(`/api/words/my?${new URLSearchParams({ locale })}`);
}

export function addMyWord(text: string, locale: Locale) {
  return request<MyWord>("/api/words/my", { method: "POST", body: JSON.stringify({ text, locale }) });
}

export function removeMyWord(id: string) {
  return request<void>(`/api/words/my/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export function reportWordMistake(input: { wordId: string; locale: Locale; reason: WordReportReason; comment?: string }) {
  return request<{ ok: true }>("/api/words/report", { method: "POST", body: JSON.stringify(input) });
}
