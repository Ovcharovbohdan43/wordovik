import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { getDb } from "@/lib/db";
import { LOCALES } from "@/i18n/locales";
import { reportWord, WORD_REPORT_COMMENT_MAX, WORD_REPORT_REASONS } from "@/modules/words/reports";

const BodySchema = z.object({
  wordId: z.string().min(1).max(100),
  locale: z.enum(LOCALES),
  reason: z.enum(WORD_REPORT_REASONS),
  comment: z.string().max(WORD_REPORT_COMMENT_MAX).optional(),
});

/** A learner reports a mistake in a word card. */
export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  await reportWord(await getDb(), { userId: user.id, ...body });
  return NextResponse.json({ ok: true });
});
