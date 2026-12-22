import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { startLevelTest } from "@/modules/level-test/service";

/** Starts the level test or continues the open one. */
export const POST = withErrorHandling(async () => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  return NextResponse.json(await startLevelTest(await getDb(), { userId: user.id }));
});
