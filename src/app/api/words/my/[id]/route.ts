import { NextResponse } from "next/server";
import { withErrorHandling } from "@/lib/api";
import { getSessionUser } from "@/lib/auth/server";
import { AppError } from "@/lib/errors";
import { getDb } from "@/lib/db";
import { removeMyWord } from "@/modules/words/service";

export const DELETE = withErrorHandling(async (_request: Request, { params }: RouteContext<"/api/words/my/[id]">) => {
  const user = await getSessionUser();
  if (!user) throw new AppError("unauthorized");
  const { id } = await params;
  await removeMyWord(await getDb(), user.id, id);
  return new NextResponse(null, { status: 204 });
});
