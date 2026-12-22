import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { answerLevelQuestion } from "@/modules/level-test/service";

/** `answer: null` means "I don't know". */
const BodySchema = z.object({ index: z.number().int().min(0).max(100), answer: z.string().max(100).nullable() });

export const POST = withErrorHandling(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  return NextResponse.json(await answerLevelQuestion(await getDb(), { userId: user.id, testId: (await params).id, ...body }));
});
