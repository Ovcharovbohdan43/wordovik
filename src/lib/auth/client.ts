"use client";

import { createAuthClient } from "better-auth/react";
import { inferAdditionalFields } from "better-auth/client/plugins";

/** Browser auth client; talks to /api/auth on the current origin. */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields({ user: { uiLocale: { type: "string", required: false } } })],
});
