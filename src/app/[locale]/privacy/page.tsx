import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import ru from "@/content/privacy/ru.json";
import uk from "@/content/privacy/uk.json";
import type { Locale } from "@/i18n/locales";
import { env } from "@/lib/env";
import { publicPage } from "@/lib/seo";

const CONTENT = { ru, uk };

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const { locale } = await params;
  const c = CONTENT[locale as Locale] ?? ru;
  return publicPage(locale, "/privacy", { title: c.title, description: c.description });
}

export default async function PrivacyPage({ params }: PageProps<"/[locale]/privacy">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const c = CONTENT[locale];
  const email = env().CONTACT_EMAIL;
  return (
    <article className="mx-auto max-w-3xl">
      <h1 className="text-2xl font-extrabold min-[360px]:text-3xl sm:text-4xl">{c.title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{c.updated}</p>
      {c.sections.map((s) => (
        <section key={s.heading} className="mt-8">
          <h2 className="text-xl font-bold">{s.heading}</h2>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 leading-relaxed">
            {s.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
      {email && <p className="mt-8">{c.contact.replace("{email}", email)}</p>}
    </article>
  );
}
