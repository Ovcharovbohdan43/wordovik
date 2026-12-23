import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { reportAttempt } from "@/modules/translation-tenses/reports";

/** The learner disagrees with the verdict on their own answer. */
export const POST = withErrorHandling(async (_request: Request, { params }: RouteContext<"/api/attempts/[id]/report">) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  await reportAttempt(await getDb(), { userId: user.id, attemptId: (await params).id });
  return NextResponse.json({ ok: true });
});
