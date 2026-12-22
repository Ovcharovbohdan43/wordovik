import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";
import type { KeyValueStore, RateLimiter, RateLimitResult } from "./types";

export class UpstashKeyValueStore implements KeyValueStore {
  constructor(private readonly redis: Redis) {}

  async get<T>(key: string): Promise<T | null> {
    return (await this.redis.get<T>(key)) ?? null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.redis.set(key, value, { ex: ttlSeconds });
  }

  async incrBy(key: string, amount: number, ttlSeconds: number): Promise<number> {
    const [value] = await this.redis.pipeline().incrby(key, amount).expire(key, ttlSeconds, "NX").exec<[number, number]>();
    return value;
  }
}

export class UpstashRateLimiter implements RateLimiter {
  private readonly limiter: Ratelimit;

  constructor(redis: Redis, maxRequests: number, windowSeconds: number, prefix: string) {
    this.limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(maxRequests, `${windowSeconds} s`),
      prefix,
    });
  }

  async limit(key: string): Promise<RateLimitResult> {
    const r = await this.limiter.limit(key);
    return { success: r.success, remaining: r.remaining, resetAt: r.reset };
  }
}

export function createRedis(url: string, token: string): Redis {
  return new Redis({ url, token });
}
