import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { LOCALES } from "@/i18n/locales";
import { getWordsDeps } from "@/modules/words/deps";
import { buildSession, getUserLevel } from "@/modules/words/service";

const QuerySchema = z.object({ locale: z.enum(LOCALES), more: z.literal("1").optional() });

export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { locale, more } = QuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  const deps = await getWordsDeps();
  const level = await getUserLevel(deps.db, user.id);
  if (!level) throw new AppError("invalid_input", "Choose a level first");
  return NextResponse.json(await buildSession(deps, { userId: user.id, locale, level, extra: more === "1" }));
});
