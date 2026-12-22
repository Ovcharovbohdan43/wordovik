"use client";

import { useState } from "react";
import { MailCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth/client";

export function VerifyEmailBanner({ email }: { email: string }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");
  async function send() {
    setState("busy");
    const { error } = await authClient.sendVerificationEmail({ email, callbackURL: `/${locale}/dashboard` });
    setState(error ? "failed" : "sent");
  }
  return (
    <Alert className="mb-6 rounded-2xl">
      <MailCheck aria-hidden="true" />
      <AlertDescription className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span role="status">{state === "sent" ? t("verifySent", { email }) : state === "failed" ? t("resetRequestFailed") : t("verifyText", { email })}</span>
        {state !== "sent" && (
          <Button size="sm" variant="outline" className="rounded-full" disabled={state === "busy"} onClick={send}>
            {t("verifySend")}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
