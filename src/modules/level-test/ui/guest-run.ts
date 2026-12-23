import { request } from "@/lib/api-client";
import type { GuestTestState } from "../types";

/** The run of a visitor without an account, kept in this browser. */
interface Saved {
  token: string;
  done: boolean;
  /** The visitor asked to save the result, so an existing account may take it as well. */
  wanted?: boolean;
}
const KEY = "wordovik:level-guest";

function read(): Saved | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
    return typeof saved?.token === "string" ? saved : null;
  } catch {
    return null;
  }
}

function write(saved: Saved | null) {
  try {
    if (saved) localStorage.setItem(KEY, JSON.stringify(saved));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage the test still works until the page is closed.
  }
}

/** For browsers that refuse storage. */
let current = "";

async function send(body: object): Promise<GuestTestState> {
  const state = await request<GuestTestState>("/api/level/guest", { method: "POST", body: JSON.stringify(body) });
  current = state.token;
  write({ token: state.token, done: !!state.result });
  return state;
}

/** Continues the open run or starts a new one. */
export function startGuestTest() {
  const saved = read();
  return send(saved && !saved.done ? { token: saved.token } : {});
}

export const answerGuestQuestion = (index: number, answer: string | null, skip?: boolean) => send({ token: current, index, answer, skip });

/** The finished result from an earlier visit, or null. */
export async function lastGuestResult() {
  const saved = read();
  return saved?.done ? (await send({ token: saved.token })).result : null;
}

export function wantGuestResult() {
  const saved = read();
  if (saved) write({ ...saved, wanted: true });
}

/** After signing up (or signing in from the result) the run moves into the account. Never gets in the way of entering. */
export async function claimGuestRun({ isNew }: { isNew: boolean }): Promise<void> {
  const saved = read();
  if (!saved || !(isNew || saved.wanted)) return;
  try {
    await request("/api/level/claim", { method: "POST", body: JSON.stringify({ token: saved.token }) });
    write(null);
  } catch {
    // The run stays in the browser for the next time.
  }
}
