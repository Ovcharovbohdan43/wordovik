import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { getTestedLevel } from "@/modules/level-test/service";
import { LevelChip } from "@/modules/level-test/ui/LevelChip";
import { getProgressData } from "@/modules/progress/queries";
import { ProgressView } from "@/modules/progress/ui/ProgressView";
import { listReports } from "@/modules/reports/service";
import { ReportsList } from "@/modules/reports/ui/ReportsList";

export async function generateMetadata({ params }: PageProps<"/[locale]/progress">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "progress" });
  return { title: t("title") };
}

export default async function ProgressPage({ params }: PageProps<"/[locale]/progress">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });

  const t = await getTranslations("progress");
  const db = await getDb();
  const [data, reports, level] = await Promise.all([getProgressData(db, { userId: user.id }), listReports(db, user.id), getTestedLevel(db, user.id)]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">{t("title")}</h1>
        {level && <LevelChip level={level} />}
      </div>
      <p className="mb-6 mt-1 max-w-2xl text-muted-foreground">{t("subtitle")}</p>
      <ProgressView data={data} />
      <ReportsList reports={reports} />
    </>
  );
}
