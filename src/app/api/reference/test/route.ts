import { NextResponse } from "next/server";
import { z } from "zod";
import { LOCALES } from "@/i18n/locales";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { isGrammarPageId, type GrammarPageId } from "@/modules/grammar/catalog";
import { startTest } from "@/modules/topic-test/service";

const BodySchema = z.object({ page: z.string().refine(isGrammarPageId), locale: z.enum(LOCALES) });

/** Starts the test of a reference topic or continues the open one. */
export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { page, locale } = BodySchema.parse(await request.json());
  return NextResponse.json(await startTest(await getDb(), { userId: user.id, page: page as GrammarPageId, locale }));
});
