import { SENTRY_OPTIONS } from "@/lib/sentry-options";

/** Browser errors go to Sentry only when NEXT_PUBLIC_SENTRY_DSN is set at build time; otherwise nothing is loaded. */
if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
  void import("@sentry/nextjs").then((Sentry) =>
    Sentry.init({ dsn: process.env.NEXT_PUBLIC_SENTRY_DSN, ...SENTRY_OPTIONS }),
  );
}
