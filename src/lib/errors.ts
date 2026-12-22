export type AppErrorCode =
  | "invalid_input"
  | "unauthorized"
  | "not_found"
  | "rate_limited"
  | "quota_exceeded"
  | "budget_exceeded"
  | "ai_unavailable"
  | "translator_unavailable"
  | "unknown_word"
  | "not_eligible"
  | "pro_required";

const HTTP_STATUS: Record<AppErrorCode, number> = {
  invalid_input: 400,
  unauthorized: 401,
  not_found: 404,
  rate_limited: 429,
  quota_exceeded: 429,
  budget_exceeded: 503,
  ai_unavailable: 503,
  translator_unavailable: 503,
  unknown_word: 422,
  not_eligible: 409,
  pro_required: 403,
};

/** Expected, user-facing failure. The UI maps `code` to a localized message. */
export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message?: string,
    public readonly details?: Record<string, unknown>,
  ) {
    super(message ?? code);
    this.name = "AppError";
  }

  get status(): number {
    return HTTP_STATUS[this.code];
  }
}
