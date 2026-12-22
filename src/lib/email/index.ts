import { env } from "@/lib/env";

export interface Letter {
  subject: string;
  text: string;
  html: string;
}

/** True when letters really leave the server. */
export const canSendEmail = () => env().EMAIL_PROVIDER === "resend";

/** Password reset is offered in development too: the link is printed to the server console. */
export const canResetPassword = () => canSendEmail() || env().APP_ENV !== "production";

export async function sendEmail(letter: Letter & { to: string }): Promise<void> {
  const e = env();
  if (e.EMAIL_PROVIDER === "log") {
    // Letters carry secret links: never print them in production logs.
    if (e.APP_ENV === "production") console.error("Email is not configured: a letter was not sent");
    else if (e.NODE_ENV !== "test") console.info(`[email] ${letter.subject}\n${letter.text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: e.EMAIL_FROM, to: [letter.to], subject: letter.subject, text: letter.text, html: letter.html }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email provider answered ${res.status}`);
}
