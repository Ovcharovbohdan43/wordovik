const limitMock = vi.hoisted(() => vi.fn());
vi.mock("@upstash/ratelimit", () => {
  class Ratelimit {
    static slidingWindow = vi.fn(() => "window");
    constructor(public opts: unknown) {}
    limit = limitMock;
  }
  return { Ratelimit };
});

import type { Redis } from "@upstash/redis";
import { createRedis, UpstashKeyValueStore, UpstashRateLimiter } from "./upstash";

function fakeRedis() {
  const data = new Map<string, unknown>();
  const calls: unknown[][] = [];
  const redis = {
    get: vi.fn(async (k: string) => data.get(k) ?? null),
    set: vi.fn(async (k: string, v: unknown, opts: unknown) => {
      calls.push(["set", k, v, opts]);
      data.set(k, v);
    }),
    pipeline: () => {
      const ops: Array<() => unknown> = [];
      const p = {
        incrby: (k: string, n: number) => {
          ops.push(() => {
            const next = ((data.get(k) as number) ?? 0) + n;
            data.set(k, next);
            return next;
          });
          return p;
        },
        expire: (k: string, ttl: number, mode: string) => {
          ops.push(() => {
            calls.push(["expire", k, ttl, mode]);
            return 1;
          });
          return p;
        },
        exec: async () => ops.map((op) => op()),
      };
      return p;
    },
  };
  return { redis: redis as unknown as Redis, calls };
}

describe("UpstashKeyValueStore", () => {
  it("gets, sets with TTL and increments atomically with expire NX", async () => {
    const { redis, calls } = fakeRedis();
    const store = new UpstashKeyValueStore(redis);
    expect(await store.get("missing")).toBeNull();
    await store.set("k", { a: 1 }, 60);
    expect(calls).toContainEqual(["set", "k", { a: 1 }, { ex: 60 }]);
    expect(await store.get("k")).toEqual({ a: 1 });
    expect(await store.incrBy("c", 2, 30)).toBe(2);
    expect(await store.incrBy("c", 3, 30)).toBe(5);
    expect(calls).toContainEqual(["expire", "c", 30, "NX"]);
  });
});

describe("UpstashRateLimiter", () => {
  it("maps the Upstash result", async () => {
    limitMock.mockResolvedValue({ success: false, remaining: 0, reset: 123 });
    const limiter = new UpstashRateLimiter(fakeRedis().redis, 5, 60, "rl");
    expect(await limiter.limit("u")).toEqual({ success: false, remaining: 0, resetAt: 123 });
  });
});

it("creates a Redis client", () => {
  expect(createRedis("https://example.upstash.io", "token")).toBeTruthy();
});
