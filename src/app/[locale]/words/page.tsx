import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { getUserLevel, getWordsOverview } from "@/modules/words/service";
import { WordsHome } from "@/modules/words/ui/WordsHome";

export async function generateMetadata({ params }: PageProps<"/[locale]/words">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "words" });
  return { title: t("title") };
}

export default async function WordsPage({ params }: PageProps<"/[locale]/words">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });

  const db = await getDb();
  const level = await getUserLevel(db, user.id);
  const overview = level ? await getWordsOverview(db, user.id, level) : null;
  const t = await getTranslations("words");

  return (
    <>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="mb-6 mt-1 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
      <WordsHome overview={overview} />
      <p className="mt-10 text-xs text-muted-foreground">
        {t.rich("listCredit", {
          cefrj: (chunks) => (
            <a className="underline underline-offset-2" href="https://www.cefr-j.org/" target="_blank" rel="noreferrer">
              {chunks}
            </a>
          ),
          octanove: (chunks) => (
            <a className="underline underline-offset-2" href="https://github.com/openlanguageprofiles/olp-en-cefrj" target="_blank" rel="noreferrer">
              {chunks}
            </a>
          ),
        })}
      </p>
    </>
  );
}
