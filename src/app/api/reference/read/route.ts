import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { isGrammarPageId } from "@/modules/grammar/catalog";
import { markPageRead } from "@/modules/grammar/reading";

const BodySchema = z.object({ page: z.string().refine(isGrammarPageId) });

/** The learner scrolled to the end of a reference page. */
export const POST = withErrorHandling(async (request: Request) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { page } = BodySchema.parse(await request.json());
  await markPageRead(await getDb(), user.id, page as Parameters<typeof markPageRead>[2]);
  return new NextResponse(null, { status: 204 });
});
