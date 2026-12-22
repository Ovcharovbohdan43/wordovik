import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { getDb } from "@/lib/db";
import { recordReview } from "@/modules/words/service";

const BodySchema = z.object({
  wordId: z.string().min(1).max(100),
  correct: z.boolean(),
  direction: z.enum(["forward", "reverse", "typed"]),
});

export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  return NextResponse.json(await recordReview({ db: await getDb() }, { userId: user.id, ...body }));
});
