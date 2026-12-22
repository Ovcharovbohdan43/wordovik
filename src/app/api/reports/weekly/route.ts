import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { LOCALES } from "@/i18n/locales";
import { getReportsDeps } from "@/modules/reports/deps";
import { generateWeeklyReport, getReportStatus } from "@/modules/reports/service";

const BodySchema = z.object({ locale: z.enum(LOCALES) });

/** Whether last week's report can be offered. Free: no AI call. */
export const GET = withErrorHandling(async () => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  return NextResponse.json(await getReportStatus(await getReportsDeps(), user.id));
});

/** Writes last week's report (the paid step), or returns the one already written. */
export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { locale } = BodySchema.parse(await request.json());
  return NextResponse.json(await generateWeeklyReport(await getReportsDeps(), { userId: user.id, locale }));
});
