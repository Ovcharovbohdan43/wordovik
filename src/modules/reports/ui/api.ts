import { request } from "@/lib/api-client";
import type { Locale } from "@/i18n/locales";
import type { ReportStatus, WeeklyReportView } from "../types";

export const fetchReportStatus = () => request<ReportStatus>("/api/reports/weekly");

export const requestWeeklyReport = (locale: Locale) =>
  request<WeeklyReportView>("/api/reports/weekly", { method: "POST", body: JSON.stringify({ locale }) });
