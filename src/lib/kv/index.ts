import { env } from "@/lib/env";
import { MemoryKeyValueStore, WindowRateLimiter } from "./memory";
import type { KeyValueStore, RateLimiter } from "./types";

export type { KeyValueStore, RateLimiter, RateLimitResult } from "./types";

interface Kv {
  store: KeyValueStore;
  checkLimiter: RateLimiter;
}

const globalForKv = globalThis as unknown as { __kv?: Promise<Kv> };

async function createKv(): Promise<Kv> {
  const e = env();
  const perMinute = e.RATE_LIMIT_CHECKS_PER_MINUTE;
  if (e.UPSTASH_REDIS_REST_URL && e.UPSTASH_REDIS_REST_TOKEN) {
    const { createRedis, UpstashKeyValueStore, UpstashRateLimiter } = await import("./upstash");
    const redis = createRedis(e.UPSTASH_REDIS_REST_URL, e.UPSTASH_REDIS_REST_TOKEN);
    return {
      store: new UpstashKeyValueStore(redis),
      checkLimiter: new UpstashRateLimiter(redis, perMinute, 60, "rl:check"),
    };
  }
  if (e.APP_ENV === "production") {
    console.warn("Upstash is not configured: rate limits and caches are per-instance only");
  }
  const store = new MemoryKeyValueStore();
  return { store, checkLimiter: new WindowRateLimiter(store, perMinute, 60, "rl:check") };
}

export function getKv(): Promise<Kv> {
  globalForKv.__kv ??= createKv();
  return globalForKv.__kv;
}
