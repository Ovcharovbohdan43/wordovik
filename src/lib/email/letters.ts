import ru from "../../../messages/ru.json";
import uk from "../../../messages/uk.json";
import type { Locale } from "@/i18n/locales";
import type { Letter } from "./index";

const MESSAGES = { ru, uk };

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function compose(locale: Locale, m: { subject: string; text: string; button: string; ignore: string }, url: string): Letter {
  return {
    subject: m.subject,
    text: `${m.text}\n\n${url}\n\n${m.ignore}`,
    html: `<!doctype html><html lang="${locale}"><body style="margin:0;padding:32px;background:#f3f0ec;font-family:Arial,sans-serif;color:#1a1c22">
<div style="max-width:480px;margin:0 auto;padding:32px;background:#fff;border-radius:20px">
<h1 style="margin:0 0 16px;font-size:22px">${m.subject}</h1><p style="line-height:1.5">${m.text}</p>
<p style="margin:28px 0"><a href="${escapeHtml(url)}" style="display:inline-block;padding:14px 28px;border-radius:999px;background:#c4353b;color:#fff;font-weight:bold;text-decoration:none">${m.button}</a></p>
<p style="font-size:13px;color:#5b5f6b">${m.ignore}</p></div></body></html>`,
  };
}

export const resetPasswordLetter = (locale: Locale, url: string) => compose(locale, MESSAGES[locale].emails.reset, url);
export const verifyEmailLetter = (locale: Locale, url: string) => compose(locale, MESSAGES[locale].emails.verify, url);
