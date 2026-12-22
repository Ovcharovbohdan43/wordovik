import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { getTestedLevel } from "@/modules/level-test/service";
import { LevelTest } from "@/modules/level-test/ui/LevelTest";

export async function generateMetadata({ params }: PageProps<"/[locale]/level">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "level" });
  return { title: t("title"), robots: { index: false } };
}

export default async function LevelPage({ params }: PageProps<"/[locale]/level">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });
  const t = await getTranslations("level");
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl font-extrabold">{t("title")}</h1>
      <LevelTest current={await getTestedLevel(await getDb(), user.id)} />
    </div>
  );
}
