import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { LOCALES } from "@/i18n/locales";
import { getWordsDeps } from "@/modules/words/deps";
import { addMyWord, listMyWords } from "@/modules/words/service";

const QuerySchema = z.object({ locale: z.enum(LOCALES) });
const BodySchema = z.union([
  z.object({ text: z.string().min(1).max(60), locale: z.enum(LOCALES) }),
  z.object({ wordId: z.string().min(1).max(60), locale: z.enum(LOCALES) }),
]);

export const GET = withErrorHandling(async (request: NextRequest) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { locale } = QuerySchema.parse(Object.fromEntries(request.nextUrl.searchParams));
  const deps = await getWordsDeps();
  return NextResponse.json(await listMyWords(deps.db, user.id, locale));
});

export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const body = BodySchema.parse(await request.json());
  return NextResponse.json(await addMyWord(await getWordsDeps(), { userId: user.id, ...body }), { status: 201 });
});
