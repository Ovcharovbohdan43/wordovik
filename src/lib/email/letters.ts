import ru from "../../../messages/ru.json";
import uk from "../../../messages/uk.json";
import type { Locale } from "@/i18n/locales";
import { siteUrl } from "@/lib/seo";
import type { Letter } from "./index";

const MESSAGES = { ru, uk };

/** Pictures are PNG: many mail programs do not show WebP. Sizes are half of the file, for sharp screens. */
const PICTURES = {
  confirm: { file: "confirm.png", width: 108 },
  welcome: { file: "welcome.png", width: 109 },
  password: { file: "password.png", width: 130 },
};

interface Texts {
  subject: string;
  /** Shown by mail programs next to the subject. */
  preview: string;
  title: string;
  text: string;
  button: string;
  /** What to do if the letter is a surprise. */
  note: string;
  steps?: string[];
}

export const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const FONT = "font-family:Manrope,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

/**
 * Tables and inline styles only: that is what mail programs, Outlook included, agree on.
 * Letters never contain the learner's name: anyone can type any name and address into the sign-up form,
 * and a name like "You won, visit ..." would turn our letters into somebody else's advertising.
 */
function compose(locale: Locale, picture: keyof typeof PICTURES, m: Texts, url: string, linkHint: string | null): Letter {
  const { file, width } = PICTURES[picture];
  const { footer } = MESSAGES[locale].emails;
  const href = escapeHtml(url);
  const steps = m.steps ?? [];
  const stepRows = steps
    .map(
      (step, i) =>
        `<tr><td width="28" valign="top" style="padding:6px 12px 6px 0"><div style="width:28px;height:28px;border-radius:14px;background:#fbe9e7;color:#b02c32;font-size:14px;font-weight:700;line-height:28px;text-align:center">${i + 1}</div></td><td style="padding:8px 0;font-size:15px;line-height:22px;color:#33363f">${escapeHtml(step)}</td></tr>`,
    )
    .join("");
  return {
    subject: m.subject,
    text: [m.title, m.text, ...steps.map((s, i) => `${i + 1}. ${s}`), `${m.button}: ${url}`, m.note, footer].join("\n\n"),
    html: `<!doctype html>
<html lang="${locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${escapeHtml(m.subject)}</title></head>
<body style="margin:0;padding:0;background:#f3f0ec">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(m.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f0ec"><tr><td align="center" style="padding:32px 16px;${FONT}">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px">
<tr><td align="center" style="padding-bottom:20px;font-size:20px;font-weight:800;color:#1a1c22"><a href="${siteUrl()}/${locale}" style="color:#1a1c22;text-decoration:none">Wordovik</a></td></tr>
<tr><td style="padding:36px 32px;background:#ffffff;border-radius:24px">
<img src="${siteUrl()}/email/${file}" width="${width}" height="140" alt="" style="display:block;margin:0 auto 24px;border:0">
<h1 style="margin:0 0 12px;font-size:24px;line-height:31px;font-weight:800;text-align:center;color:#1a1c22">${escapeHtml(m.title)}</h1>
<p style="margin:0;font-size:16px;line-height:25px;text-align:center;color:#33363f">${escapeHtml(m.text)}</p>
${stepRows && `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:24px 0 0">${stepRows}</table>`}
<table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:28px auto"><tr><td align="center" bgcolor="#c4353b" style="border-radius:26px"><a href="${href}" style="display:inline-block;padding:15px 32px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none">${escapeHtml(m.button)}</a></td></tr></table>
${linkHint === null ? "" : `<p style="margin:0 0 20px;font-size:13px;line-height:20px;color:#5b5f6b">${escapeHtml(linkHint)}<br><a href="${href}" style="color:#b02c32;word-break:break-all">${href}</a></p>`}
<p style="margin:0;padding-top:20px;border-top:1px solid #ece7e1;font-size:13px;line-height:20px;color:#5b5f6b">${escapeHtml(m.note)}</p>
</td></tr>
<tr><td align="center" style="padding:20px 16px 0;font-size:12px;line-height:18px;color:#6a6e79">${escapeHtml(footer)}</td></tr>
</table></td></tr></table></body></html>`,
  };
}

const emails = (locale: Locale) => MESSAGES[locale].emails;

/** After signing up: the address is confirmed by the link. */
export const verifyEmailLetter = (locale: Locale, url: string) => compose(locale, "confirm", emails(locale).verify, url, emails(locale).linkHint);
/** After the address is confirmed: what to start with. */
export const welcomeLetter = (locale: Locale) => compose(locale, "welcome", emails(locale).welcome, `${siteUrl()}/${locale}/level`, null);
export const resetPasswordLetter = (locale: Locale, url: string) => compose(locale, "password", emails(locale).reset, url, emails(locale).linkHint);
/** After a reset: the owner of the account finds out even if it was someone else. */
export const passwordChangedLetter = (locale: Locale) => compose(locale, "password", emails(locale).changed, `${siteUrl()}/${locale}/sign-in`, null);
