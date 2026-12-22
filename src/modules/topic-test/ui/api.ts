import type { Locale } from "@/i18n/locales";
import { request } from "@/lib/api-client";
import type { GrammarPageId } from "@/modules/grammar/catalog";
import type { AnswerResult, TestState, TopicStatuses } from "../types";

export const fetchTopicStatuses = () => request<TopicStatuses>("/api/reference/status");

export const startTopicTest = (page: GrammarPageId, locale: Locale) =>
  request<TestState>("/api/reference/test", { method: "POST", body: JSON.stringify({ page, locale }) });

export const answerTopicQuestion = (testId: string, index: number, answer: string) =>
  request<AnswerResult>(`/api/reference/test/${testId}`, { method: "POST", body: JSON.stringify({ index, answer }) });
