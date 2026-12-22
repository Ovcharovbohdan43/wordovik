import { MemoryKeyValueStore } from "./memory";
import { UpstashKeyValueStore } from "./upstash";

async function loadFresh() {
  vi.resetModules();
  delete (globalThis as { __kv?: unknown }).__kv;
  return import("./index");
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getKv", () => {
  it("falls back to in-memory storage without Upstash config", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    const { getKv } = await loadFresh();
    const kv = await getKv();
    expect(kv.store.constructor.name).toBe(MemoryKeyValueStore.name);
    expect(await getKv()).toBe(kv);
  });

  it("uses Upstash when configured", async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.upstash.io");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "token");
    const { getKv } = await loadFresh();
    expect((await getKv()).store.constructor.name).toBe(UpstashKeyValueStore.name);
  });
});
