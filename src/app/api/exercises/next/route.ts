import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { LOCALES } from "@/i18n/locales";
import { TENSE_IDS } from "@/modules/tenses/tenses";
import { pickNextExercise } from "@/modules/translation-tenses/selection";

const QuerySchema = z.object({
  locale: z.enum(LOCALES),
  exclude: z
    .string()
    .max(1000)
    .transform((s) => s.split(",").filter(Boolean))
    .optional(),
  tenses: z
    .string()
    .transform((s) => s.split(",").filter(Boolean))
    .pipe(z.array(z.enum(TENSE_IDS)).min(1).max(TENSE_IDS.length)),
});

export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const query = QuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  const next = await pickNextExercise(await getDb(), {
    userId: user.id,
    tenseIds: query.tenses,
    locale: query.locale,
    excludeIds: query.exclude,
  });
  return NextResponse.json(next, { headers: { "Cache-Control": "no-store" } });
});
