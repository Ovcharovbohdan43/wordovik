import type { Instrumentation } from "next";
import { SENTRY_OPTIONS } from "@/lib/sentry-options";

/** Error monitoring is off until SENTRY_DSN is set. */
export async function register() {
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({ dsn: process.env.SENTRY_DSN, environment: process.env.APP_ENV, ...SENTRY_OPTIONS });
}

export const onRequestError: Instrumentation.onRequestError = async (...args) => {
  if (!process.env.SENTRY_DSN) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.captureRequestError(...args);
  await Sentry.flush(2000);
};
