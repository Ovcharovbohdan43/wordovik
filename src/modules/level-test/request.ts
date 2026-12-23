import { z } from "zod";
import { MAX_ANSWER_LENGTH } from "@/modules/translation-tenses/normalize";

/** `answer: null` means "I don't know"; `skip` leaves out the rest of the listening. */
export const AnswerSchema = z.object({ index: z.number().int().min(0).max(100), answer: z.string().max(MAX_ANSWER_LENGTH).nullable(), skip: z.boolean().optional() });

/** A full run with long answers is about 30 KB; nothing bigger is worth checking. */
export const TokenSchema = z.string().max(80_000);
