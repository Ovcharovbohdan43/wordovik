export interface RateLimitResult {
  success: boolean;
  remaining: number;
  /** Epoch ms when the window resets. */
  resetAt: number;
}

/** Fixed/sliding window limiter keyed by an arbitrary identifier (user id, IP). */
export interface RateLimiter {
  limit(key: string): Promise<RateLimitResult>;
}

/** Minimal key-value store shared by every app instance (Redis in production). */
export interface KeyValueStore {
  get<T>(key: string): Promise<T | null>;
  set<T>(key: string, value: T, ttlSeconds: number): Promise<void>;
  /** Atomically increments an integer counter, creating it with the given TTL. */
  incrBy(key: string, amount: number, ttlSeconds: number): Promise<number>;
}
