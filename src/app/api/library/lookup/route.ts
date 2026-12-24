import { NextResponse } from "next/server";
import { z } from "zod";
import { LOCALES } from "@/i18n/locales";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { lookupWord } from "@/modules/library/lookup";
import { MAX_SENTENCE_CHARS } from "@/modules/library/types";
import { getTranslatorDeps } from "@/modules/translator/deps";

const BodySchema = z.object({
  word: z.string().min(1).max(60),
  sentence: z.string().min(1).max(MAX_SENTENCE_CHARS),
  locale: z.enum(LOCALES),
});

export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  const [db, translator] = await Promise.all([getDb(), getTranslatorDeps()]);
  return NextResponse.json(await lookupWord({ db, translator }, { userId: user.id, ...body }));
});
