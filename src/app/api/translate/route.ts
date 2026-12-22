import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { LOCALES } from "@/i18n/locales";
import { getTranslatorDeps } from "@/modules/translator/deps";
import { translateText } from "@/modules/translator/service";
import { MAX_TRANSLATE_CHARS } from "@/modules/translator/types";

const BodySchema = z.object({ text: z.string().min(1).max(MAX_TRANSLATE_CHARS), locale: z.enum(LOCALES) });

export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  return NextResponse.json(await translateText(await getTranslatorDeps(), { userId: user.id, ...body }));
});
