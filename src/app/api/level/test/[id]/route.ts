import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { AnswerSchema } from "@/modules/level-test/request";
import { answerLevelQuestion } from "@/modules/level-test/service";

export const POST = withErrorHandling(async (request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = AnswerSchema.parse(await request.json());
  return NextResponse.json(await answerLevelQuestion(await getDb(), { userId: user.id, testId: (await params).id, ...body }));
});
