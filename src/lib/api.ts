import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "@/lib/errors";
import { reportError } from "@/lib/report-error";

export type ApiErrorBody = { error: string; details?: Record<string, unknown> };

/** Maps expected errors to JSON with a stable `error` code; hides internals on unexpected ones. */
export function toErrorResponse(err: unknown): NextResponse<ApiErrorBody> {
  if (err instanceof AppError) {
    return NextResponse.json({ error: err.code, details: err.details }, { status: err.status });
  }
  if (err instanceof ZodError) {
    return NextResponse.json({ error: "invalid_input" }, { status: 400 });
  }
  console.error(err);
  return NextResponse.json({ error: "unknown" }, { status: 500 });
}

export function withErrorHandling<A extends unknown[]>(handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      if (!(err instanceof AppError) && !(err instanceof ZodError)) await reportError(err);
      return toErrorResponse(err);
    }
  };
}
