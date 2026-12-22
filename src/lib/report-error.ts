import { env } from "@/lib/env";

/** Sends an unexpected server error to Sentry when SENTRY_DSN is set. Never throws. */
export async function reportError(err: unknown): Promise<void> {
  if (!env().SENTRY_DSN) return;
  try {
    const Sentry = await import("@sentry/nextjs");
    Sentry.captureException(err);
    // Serverless instances may freeze right after the response.
    await Sentry.flush(2000);
  } catch (e) {
    console.error("Sentry:", e);
  }
}
