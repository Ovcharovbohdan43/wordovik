import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { claimGuestTest } from "@/modules/level-test/guest";
import { TokenSchema } from "@/modules/level-test/request";

/** Saves the test taken before signing up. */
export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { token } = z.object({ token: TokenSchema }).parse(await request.json());
  return NextResponse.json(await claimGuestTest(await getDb(), { userId: user.id, token }));
});
