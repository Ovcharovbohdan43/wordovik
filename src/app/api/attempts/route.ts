import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { LOCALES } from "@/i18n/locales";
import { TENSE_IDS } from "@/modules/tenses/tenses";
import { getCheckDeps } from "@/modules/translation-tenses/deps";
import { MAX_ANSWER_LENGTH } from "@/modules/translation-tenses/normalize";
import { checkAttempt } from "@/modules/translation-tenses/service";

const BodySchema = z.object({
  exerciseId: z.string().min(1).max(100),
  /** Empty only together with gaveUp: the service checks it. */
  answer: z.string().max(MAX_ANSWER_LENGTH),
  locale: z.enum(LOCALES),
  guessedTense: z.enum(TENSE_IDS).optional(),
  hinted: z.boolean().optional(),
  gaveUp: z.boolean().optional(),
});

export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  const result = await checkAttempt(await getCheckDeps(), { userId: user.id, ...body });
  return NextResponse.json(result);
});
