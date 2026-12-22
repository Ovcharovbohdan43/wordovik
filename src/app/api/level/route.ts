import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getTestedLevel } from "@/modules/level-test/service";

/** The learner's tested level for the account menu, which is rendered in the browser. */
export const GET = withErrorHandling(async () => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  return NextResponse.json({ level: await getTestedLevel(await getDb(), user.id) });
});
