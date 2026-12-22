import { getSessionCookie } from "better-auth/cookies";
import createMiddleware from "next-intl/middleware";
import { NextResponse, type NextRequest } from "next/server";
import { LOCALES } from "./i18n/locales";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);
const LANDING = new RegExp(`^/(${LOCALES.join("|")})/?$`);

/**
 * Locale routing plus one optimistic redirect: a visitor with a session cookie who
 * opens the landing page goes to the dashboard. Only the cookie's presence is checked
 * (no DB call), so the landing stays static; the dashboard validates the session itself.
 */
export default function proxy(request: NextRequest) {
  const match = request.nextUrl.pathname.match(LANDING);
  if (match && getSessionCookie(request)) {
    return NextResponse.redirect(new URL(`/${match[1]}/dashboard`, request.url));
  }
  return intl(request);
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
