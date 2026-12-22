import { MemoryKeyValueStore, WindowRateLimiter } from "./memory";

describe("MemoryKeyValueStore", () => {
  it("stores values until the TTL expires", async () => {
    let now = 0;
    const store = new MemoryKeyValueStore(() => now);
    await store.set("k", { a: 1 }, 10);
    expect(await store.get("k")).toEqual({ a: 1 });
    now = 10_001;
    expect(await store.get("k")).toBeNull();
  });

  it("increments counters and keeps the original expiry", async () => {
    let now = 0;
    const store = new MemoryKeyValueStore(() => now);
    expect(await store.incrBy("c", 2, 10)).toBe(2);
    now = 5_000;
    expect(await store.incrBy("c", 3, 10)).toBe(5);
    now = 10_001;
    expect(await store.incrBy("c", 1, 10)).toBe(1);
  });
});

describe("WindowRateLimiter", () => {
  it("allows N requests per window per key", async () => {
    let now = 0;
    const store = new MemoryKeyValueStore(() => now);
    const limiter = new WindowRateLimiter(store, 2, 60, "rl", () => now);
    expect((await limiter.limit("u")).success).toBe(true);
    expect((await limiter.limit("u")).remaining).toBe(0);
    const third = await limiter.limit("u");
    expect(third.success).toBe(false);
    expect(third.resetAt).toBe(60_000);
    expect((await limiter.limit("other")).success).toBe(true);
    now = 60_000;
    expect((await limiter.limit("u")).success).toBe(true);
  });
});
