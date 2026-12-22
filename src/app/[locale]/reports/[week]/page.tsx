import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { getReportsDeps } from "@/modules/reports/deps";
import { getReport, getReportStatus } from "@/modules/reports/service";
import { ReportRequest } from "@/modules/reports/ui/ReportRequest";
import { ReportView } from "@/modules/reports/ui/ReportView";
import { isWeekStart } from "@/modules/reports/week";

export async function generateMetadata({ params }: PageProps<"/[locale]/reports/[week]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "reports" });
  return { title: t("title") };
}

export default async function ReportPage({ params }: PageProps<"/[locale]/reports/[week]">) {
  const { locale, week } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });
  if (!isWeekStart(week)) notFound();

  const deps = await getReportsDeps();
  const report = await getReport(deps.db, user.id, week);
  if (report) return <ReportView report={report} />;

  // Not written yet: offer it only for the week a report can be made for.
  const status = await getReportStatus(deps, user.id);
  if (status.weekStart === week && status.available && status.access) return <ReportRequest />;
  notFound();
}
