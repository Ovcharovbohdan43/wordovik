/** Browser-side JSON client for the app's own API: errors surface as stable codes for translation. */
export class ApiError extends Error {
  constructor(public readonly code: string) {
    super(code);
  }
}

export async function request<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, { ...init, headers: { "Content-Type": "application/json", ...init?.headers } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(typeof body.error === "string" ? body.error : "unknown");
  return body as T;
}
