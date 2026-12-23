import type { Db } from "@/lib/db/client";
import { getUserLevel } from "@/modules/words/service";
import { createTestDb, createTestUser } from "../../../tests/helpers/db";
import { answerGuestQuestion, claimGuestTest, startGuestTest } from "./guest";
import { getLastResult, getTestedLevel, startLevelTest } from "./service";
import type { GuestTestState } from "./types";

const DAY = 86_400_000;
const NOW = new Date("2026-12-22T12:00:00Z");
const later = (days: number) => new Date(NOW.getTime() + days * DAY);

function finish(): GuestTestState {
  let state = startGuestTest({ now: NOW });
  while (state.task) state = answerGuestQuestion({ token: state.token, index: state.answered, answer: null, now: NOW });
  return state;
}
const decode = (token: string) => JSON.parse(Buffer.from(token.split(".")[0]!, "base64url").toString());

let db: Db;
beforeAll(async () => {
  db = await createTestDb();
  for (const id of ["g1", "g2", "g3"]) await createTestUser(db, id);
});

it("runs to the end without a database and shows every mistake", () => {
  const { result, token } = finish();
  expect(result).toMatchObject({ level: "A1", right: 0 });
  expect(result!.review.length).toBeGreaterThanOrEqual(36);
  expect(token.length).toBeLessThan(80_000);
  // The result opens again for a month.
  expect(startGuestTest({ token, now: later(29) }).result).toEqual(result);
  expect(startGuestTest({ token, now: later(31) }).result).toBeNull();
});

it("continues an open run for a day and takes answers in order only", () => {
  const first = startGuestTest({ now: NOW });
  const second = answerGuestQuestion({ token: first.token, index: 0, answer: "x", now: NOW });
  expect(startGuestTest({ token: second.token, now: NOW })).toMatchObject({ id: first.id, answered: 1 });
  expect(startGuestTest({ token: second.token, now: later(2) }).id).not.toBe(first.id);
  expect(() => answerGuestQuestion({ token: second.token, index: 0, answer: "x", now: NOW })).toThrow(expect.objectContaining({ code: "invalid_input" }));
  expect(() => answerGuestQuestion({ token: finish().token, index: 0, answer: "x", now: NOW })).toThrow(expect.objectContaining({ code: "invalid_input" }));
  // The token says which task is asked, but not what is right.
  expect(Object.keys(decode(first.token).items[0]).sort()).toEqual(["id", "options"]);
});

it("refuses a result written by hand", async () => {
  const { token } = finish();
  const forged = `${Buffer.from(JSON.stringify({ ...decode(token), level: "C2" })).toString("base64url")}.${token.split(".")[1]}`;
  for (const bad of [forged, "", "x", "x.y", `${token}x`.replace(".", "..")]) {
    expect(startGuestTest({ token: bad, now: NOW }).result, bad.slice(0, 5)).toBeNull();
    expect(() => answerGuestQuestion({ token: bad, index: 0, answer: "x", now: NOW })).toThrow(expect.objectContaining({ code: "not_found" }));
    expect(await claimGuestTest(db, { userId: "g3", token: bad, now: NOW })).toEqual({ level: null });
  }
  expect(await getLastResult(db, "g3")).toBeNull();
});

it("moves the result with its mistakes into the new account, once", async () => {
  const { token, result } = finish();
  expect(await claimGuestTest(db, { userId: "g1", token, now: NOW })).toEqual({ level: "A1" });
  expect(await getLastResult(db, "g1")).toEqual(result);
  expect(await getUserLevel(db, "g1")).toBe("A1");
  // The same token gives nothing to anyone else.
  expect(await claimGuestTest(db, { userId: "g2", token, now: NOW })).toEqual({ level: null });
  expect(await getTestedLevel(db, "g2")).toBeNull();
});

it("lets an unfinished run be continued after signing up", async () => {
  const now = new Date();
  const state = answerGuestQuestion({ token: startGuestTest({ now }).token, index: 0, answer: null, now });
  await claimGuestTest(db, { userId: "g2", token: state.token, now });
  expect(await startLevelTest(db, { userId: "g2", now })).toMatchObject({ id: state.id, answered: 1 });
});
