import { request } from "@/lib/api-client";
import type { CefrLevel } from "../levels";
import type { LevelTestState } from "../types";

export const fetchLevel = () => request<{ level: CefrLevel | null }>("/api/level");

export const startLevelTest = () => request<LevelTestState>("/api/level/test", { method: "POST" });

export const answerLevelQuestion = (id: string, index: number, answer: string | null, skip?: boolean) =>
  request<LevelTestState>(`/api/level/test/${id}`, { method: "POST", body: JSON.stringify({ index, answer, skip }) });
