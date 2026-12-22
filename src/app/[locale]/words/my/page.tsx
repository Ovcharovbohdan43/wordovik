import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Button } from "@/components/ui/button";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { listMyWords } from "@/modules/words/service";
import { MyWords } from "@/modules/words/ui/MyWords";

export async function generateMetadata({ params }: PageProps<"/[locale]/words/my">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "words.my" });
  return { title: t("title") };
}

export default async function MyWordsPage({ params }: PageProps<"/[locale]/words/my">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });

  const words = await listMyWords(await getDb(), user.id, locale);
  const t = await getTranslations("words.my");

  return (
    <>
      <Button asChild variant="ghost" size="sm" className="-ml-2 mb-2 rounded-full">
        <Link href="/words">
          <ArrowLeft /> {t("back")}
        </Link>
      </Button>
      <h1 className="text-3xl font-extrabold">{t("title")}</h1>
      <p className="mb-6 mt-1 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
      <MyWords initial={words} />
    </>
  );
}
