import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { Db } from "@/lib/db/client";
import { levelTest } from "@/lib/db/schema";
import { authSecret } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { setUserLevel } from "@/modules/words/service";
import { getLevelItem } from "./items";
import { studyLevel, type CefrLevel } from "./levels";
import { advance, ask, toState, type Answer, type AskedItem } from "./run";
import { RESUME_MS } from "./service";
import type { GuestTestState } from "./types";

/**
 * The test without an account. Nothing is stored on the server: the whole run travels as a signed token that
 * the browser keeps, and goes to the database only when the visitor signs up. The signature stops anyone
 * from writing a level into it by hand.
 */
interface GuestRun {
  id: string;
  items: AskedItem[];
  level: CefrLevel | null;
  createdAt: number;
  finishedAt: number | null;
}

/** A result waits this long for its owner to sign up. */
const KEEP_RESULT_MS = 30 * 24 * 3600 * 1000;

const NO_ONE_SAW = new Set<string>();

const signatureOf = (body: string) => createHmac("sha256", authSecret()).update(`level-guest:v1:${body}`).digest();

function pack(run: GuestRun): string {
  const body = Buffer.from(JSON.stringify(run)).toString("base64url");
  return `${body}.${signatureOf(body).toString("base64url")}`;
}

/** null: forged, too old or made of tasks that are not in the test any more. */
function unpack(token: string, now: Date): GuestRun | null {
  const [body = "", signature = ""] = token.split(".");
  const given = Buffer.from(signature, "base64url");
  const right = signatureOf(body);
  if (given.length !== right.length || !timingSafeEqual(given, right)) return null;
  const run = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as GuestRun;
  const until = run.finishedAt ? run.finishedAt + KEEP_RESULT_MS : run.createdAt + RESUME_MS;
  return now.getTime() < until && run.items.every((i) => getLevelItem(i.id)) ? run : null;
}

const withToken = (run: GuestRun): GuestTestState => ({ ...toState(run), token: pack(run) });

/** Continues the run of the token, also a finished one, or starts a new run. */
export function startGuestTest({ token, now = new Date(), random = Math.random }: { token?: string; now?: Date; random?: () => number }): GuestTestState {
  const saved = token ? unpack(token, now) : null;
  return withToken(saved ?? { id: randomUUID(), items: [ask([], NO_ONE_SAW, random)!], level: null, createdAt: now.getTime(), finishedAt: null });
}

export function answerGuestQuestion({ token, now = new Date(), random = Math.random, ...answer }: Answer & { token: string; now?: Date; random?: () => number }): GuestTestState {
  const run = unpack(token, now);
  if (!run) throw new AppError("not_found", "Test not found");
  if (run.finishedAt) throw new AppError("invalid_input", "The test is over");
  const { items, level } = advance(run.items, answer, NO_ONE_SAW, random);
  return withToken({ ...run, items, level, finishedAt: level && now.getTime() });
}

/** Moves the run into the account of a visitor who has signed up. A token counts once. */
export async function claimGuestTest(db: Db, { userId, token, now = new Date() }: { userId: string; token: string; now?: Date }): Promise<{ level: CefrLevel | null }> {
  const run = unpack(token, now);
  if (!run) return { level: null };
  const saved = await db
    .insert(levelTest)
    .values({
      id: run.id,
      userId,
      items: run.items,
      answered: toState(run).answered,
      level: run.level,
      createdAt: new Date(run.createdAt),
      finishedAt: run.finishedAt === null ? null : new Date(run.finishedAt),
    })
    .onConflictDoNothing()
    .returning({ id: levelTest.id });
  if (!saved.length || !run.level) return { level: null };
  await setUserLevel(db, userId, studyLevel(run.level));
  return { level: run.level };
}
