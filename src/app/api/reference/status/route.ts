import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getTopicStatuses } from "@/modules/topic-test/service";

/** Reference pages are static, so the learner's marks on them are fetched separately. */
export const GET = withErrorHandling(async () => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  return NextResponse.json(await getTopicStatuses(await getDb(), user.id), { headers: { "Cache-Control": "no-store" } });
});
