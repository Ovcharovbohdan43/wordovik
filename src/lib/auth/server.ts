import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { headers } from "next/headers";
import { getDb, type Db } from "@/lib/db";
import { schema } from "@/lib/db/schema";
import { authSecret, env } from "@/lib/env";
import { canSendEmail, sendEmail, type Letter } from "@/lib/email";
import { passwordChangedLetter, resetPasswordLetter, verifyEmailLetter, welcomeLetter } from "@/lib/email/letters";
import { isLocale, type Locale, DEFAULT_LOCALE } from "@/i18n/locales";

function localeOf(user: object): Locale {
  const value = (user as { uiLocale?: unknown }).uiLocale;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** For letters about something already done: if one is not sent, the action itself must still succeed. */
async function notify(to: string, letter: Letter) {
  try {
    await sendEmail({ to, ...letter });
  } catch (err) {
    console.error("A letter was not sent:", err);
  }
}

export function createAuth(db: Db) {
  const e = env();
  return betterAuth({
    database: drizzleAdapter(db, { provider: "pg", schema }),
    secret: authSecret(),
    baseURL: e.BETTER_AUTH_URL,
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      resetPasswordTokenExpiresIn: 60 * 60,
      // Whoever knew the old password loses access.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => sendEmail({ to: user.email, ...resetPasswordLetter(localeOf(user), url) }),
      onPasswordReset: async ({ user }) => notify(user.email, passwordChangedLetter(localeOf(user))),
    },
    emailVerification: {
      // Confirmation is optional: learning works without it.
      sendOnSignUp: canSendEmail(),
      autoSignInAfterVerification: true,
      sendVerificationEmail: async ({ user, url }) => sendEmail({ to: user.email, ...verifyEmailLetter(localeOf(user), url) }),
      afterEmailVerification: async (user) => notify(user.email, welcomeLetter(localeOf(user))),
    },
    user: {
      additionalFields: {
        uiLocale: { type: "string", required: false, defaultValue: DEFAULT_LOCALE, input: true },
      },
    },
    session: {
      // Signed cookie cache: most requests validate the session without a DB round trip.
      cookieCache: { enabled: true, maxAge: 5 * 60 },
    },
    plugins: [nextCookies()],
  });
}

export type Auth = ReturnType<typeof createAuth>;

const globalForAuth = globalThis as unknown as { __auth?: Promise<Auth> };

export function getAuth(): Promise<Auth> {
  globalForAuth.__auth ??= getDb().then(createAuth);
  return globalForAuth.__auth;
}

export interface SessionUser {
  id: string;
  email: string;
  name: string;
  uiLocale: Locale;
  emailVerified: boolean;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  // Read request headers first: this opts the calling page into dynamic rendering
  // before any DB work happens, so session-dependent pages are never prerendered.
  const requestHeaders = await headers();
  const auth = await getAuth();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) return null;
  const u = session.user;
  return { id: u.id, email: u.email, name: u.name, uiLocale: localeOf(u), emailVerified: u.emailVerified };
}
