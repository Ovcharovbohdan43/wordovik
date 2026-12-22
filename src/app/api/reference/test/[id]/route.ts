import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { answerQuestion } from "@/modules/topic-test/service";

const BodySchema = z.object({ index: z.number().int().min(0).max(100), answer: z.string().min(1).max(500) });

/** Grades the current question of a test. */
export const POST = withErrorHandling(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { id } = await params;
  const body = BodySchema.parse(await request.json());
  return NextResponse.json(await answerQuestion(await getDb(), { userId: user.id, testId: id, ...body }));
});
