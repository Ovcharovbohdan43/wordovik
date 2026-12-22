import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/locales";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { canSendEmail } from "@/lib/email";
import { VerifyEmailBanner } from "@/components/VerifyEmailBanner";
import { loadTenseReference } from "@/content/reference";
import { getDashboardData } from "@/modules/dashboard/queries";
import { getTheoryProgress } from "@/modules/grammar/reading";
import { DashboardView } from "@/modules/dashboard/ui/DashboardView";
import { TENSE_IDS, type TenseId } from "@/modules/tenses/tenses";

export async function generateMetadata({ params }: PageProps<"/[locale]/dashboard">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dashboard" });
  return { title: t("title") };
}

export default async function DashboardPage({ params }: PageProps<"/[locale]/dashboard">) {
  const { locale } = (await params) as { locale: Locale };
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });

  const now = new Date();
  const db = await getDb();
  const [data, theory, refs] = await Promise.all([
    getDashboardData(db, { userId: user.id, locale, now }),
    getTheoryProgress(db, user.id, now),
    Promise.all(TENSE_IDS.map(async (id) => [id, (await loadTenseReference(locale, id)).localName] as const)),
  ]);

  return (
    <>
      {!user.emailVerified && canSendEmail() && <VerifyEmailBanner email={user.email} />}
      <DashboardView
        name={user.name.split(" ")[0] || user.name}
        now={now.toISOString()}
        localNames={Object.fromEntries(refs) as Record<TenseId, string>}
        theory={theory}
        data={{ ...data, recent: data.recent.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })) }}
      />
    </>
  );
}
