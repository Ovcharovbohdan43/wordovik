"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { reportVerdict } from "./api";

/** "My answer is right": sends the verdict for a review by hand. */
export function Disagree({ attemptId }: { attemptId: string }) {
  const t = useTranslations("train.disagree");
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  async function send() {
    setState("sending");
    try {
      await reportVerdict(attemptId);
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <div role="status" className="mt-4 text-sm text-muted-foreground" data-testid="disagree">
      {state === "sent" ? (
        t("thanks")
      ) : (
        <>
          {state === "error" && <span className="mr-2 text-destructive">{t("failed")}</span>}
          <button type="button" disabled={state === "sending"} onClick={() => void send()} className="underline underline-offset-4 hover:text-foreground disabled:opacity-60">
            {t("send")}
          </button>
        </>
      )}
    </div>
  );
}
