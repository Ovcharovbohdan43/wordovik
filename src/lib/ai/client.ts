import Anthropic from "@anthropic-ai/sdk";
import { env } from "@/lib/env";

const globalForAi = globalThis as unknown as { __anthropic?: Anthropic };

/** Server-only Anthropic client. The SDK retries 429/5xx itself (maxRetries). */
export function getAnthropic(): Anthropic {
  if (!globalForAi.__anthropic) {
    const apiKey = env().ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
    globalForAi.__anthropic = new Anthropic({ apiKey, maxRetries: 2, timeout: 30_000 });
  }
  return globalForAi.__anthropic;
}
