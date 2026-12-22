import { expect, it, vi } from "vitest";

const postgres = vi.hoisted(() => vi.fn(() => ({ options: { parsers: {}, serializers: {} } })));
vi.mock("postgres", () => ({ default: postgres }));

import { createPostgresDb } from "./client";

it("never pipelines or prepares queries: a transaction-mode pooler loses them and the page hangs", async () => {
  await createPostgresDb("postgres://localhost/test");
  expect(postgres).toHaveBeenCalledWith("postgres://localhost/test", expect.objectContaining({ prepare: false, max_pipeline: 1 }));
});
