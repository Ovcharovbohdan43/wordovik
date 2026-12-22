import { estimateCostUsd, toTokenUsage } from "./pricing";

describe("pricing", () => {
  it("maps API usage with nullable cache fields", () => {
    expect(toTokenUsage({ input_tokens: 10, output_tokens: 5, cache_read_input_tokens: null })).toEqual({
      inputTokens: 10,
      outputTokens: 5,
      cacheReadTokens: 0,
      cacheWriteTokens: 0,
    });
  });

  it("computes Haiku 5.5 cost", () => {
    const cost = estimateCostUsd("claude-haiku-5-5", {
      inputTokens: 1_000_000,
      outputTokens: 1_000_000,
      cacheReadTokens: 1_000_000,
      cacheWriteTokens: 1_000_000,
    });
    expect(cost).toBeCloseTo(0.1 + 0.5 + 0.01 + 0.125, 6);
  });

  it("throws for unknown models instead of under-reporting spend", () => {
    expect(() => estimateCostUsd("unknown", toTokenUsage({ input_tokens: 1, output_tokens: 1 }))).toThrow();
  });
});
