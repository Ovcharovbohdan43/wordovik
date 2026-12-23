import { NextResponse } from "next/server";
import { z } from "zod";
import { withErrorHandling } from "@/lib/api";
import { answerGuestQuestion, startGuestTest } from "@/modules/level-test/guest";
import { AnswerSchema, TokenSchema } from "@/modules/level-test/request";

const BodySchema = z.union([AnswerSchema.extend({ token: TokenSchema }), z.strictObject({ token: TokenSchema.optional() })]);

/** The level test without an account: starts or continues a run, or takes an answer. No database, no paid services. */
export const POST = withErrorHandling(async (request: Request) => {
  const body = BodySchema.parse(await request.json());
  return NextResponse.json("index" in body ? answerGuestQuestion(body) : startGuestTest(body));
});
