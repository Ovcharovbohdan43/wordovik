import type { KeyValueStore, RateLimiter, RateLimitResult } from "./types";

type Clock = () => number;

/** Single-process store for local development and tests. Not shared across instances. */
export class MemoryKeyValueStore implements KeyValueStore {
  private data = new Map<string, { value: unknown; expiresAt: number }>();

  constructor(private readonly now: Clock = Date.now) {}

  private read(key: string) {
    const entry = this.data.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  async get<T>(key: string): Promise<T | null> {
    return (this.read(key)?.value as T | undefined) ?? null;
  }

  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    this.data.set(key, { value, expiresAt: this.now() + ttlSeconds * 1000 });
  }

  async incrBy(key: string, amount: number, ttlSeconds: number): Promise<number> {
    const entry = this.read(key);
    const next = ((entry?.value as number | undefined) ?? 0) + amount;
    this.data.set(key, { value: next, expiresAt: entry?.expiresAt ?? this.now() + ttlSeconds * 1000 });
    return next;
  }
}

/** Fixed-window limiter on top of any KeyValueStore. */
export class WindowRateLimiter implements RateLimiter {
  constructor(
    private readonly store: KeyValueStore,
    private readonly maxRequests: number,
    private readonly windowSeconds: number,
    private readonly prefix: string,
    private readonly now: Clock = Date.now,
  ) {}

  async limit(key: string): Promise<RateLimitResult> {
    const windowMs = this.windowSeconds * 1000;
    const windowStart = Math.floor(this.now() / windowMs) * windowMs;
    const count = await this.store.incrBy(`${this.prefix}:${key}:${windowStart}`, 1, this.windowSeconds);
    return {
      success: count <= this.maxRequests,
      remaining: Math.max(0, this.maxRequests - count),
      resetAt: windowStart + windowMs,
    };
  }
}
