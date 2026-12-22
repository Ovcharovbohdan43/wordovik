import { z } from "zod";
import { AppError } from "./errors";
import { toErrorResponse, withErrorHandling } from "./api";

describe("API error mapping", () => {
  it("maps AppError, ZodError and unknown errors", async () => {
    expect(toErrorResponse(new AppError("rate_limited")).status).toBe(429);
    expect(toErrorResponse(z.string().safeParse(1).error).status).toBe(400);
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = toErrorResponse(new Error("secret internals"));
    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ error: "unknown" });
    spy.mockRestore();
  });

  it("wraps handlers", async () => {
    const h = withErrorHandling(async () => {
      throw new AppError("not_found");
    });
    expect((await h()).status).toBe(404);
  });
});
