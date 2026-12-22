import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { getDb } from "@/lib/db";
import { WORD_LEVELS } from "@/modules/words/levels";
import { setUserLevel } from "@/modules/words/service";

const BodySchema = z.object({ level: z.enum(WORD_LEVELS) });

export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { level } = BodySchema.parse(await request.json());
  await setUserLevel(await getDb(), user.id, level);
  return NextResponse.json({ level });
});
