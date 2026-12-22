"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { AuthCard } from "@/components/AuthCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

export function ForgotPasswordForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const [state, setState] = useState<"idle" | "busy" | "sent" | "failed">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email"));
    setState("busy");
    const { error } = await authClient.requestPasswordReset({ email, redirectTo: `/${locale}/reset-password` });
    setState(error ? "failed" : "sent");
  }

  // The same answer for known and unknown addresses: the form must not reveal who has an account.
  if (state === "sent") {
    return (
      <AuthCard state="success" title={t("resetSentTitle")} text={t("resetSentText")}>
        <Button asChild size="lg" variant="outline" className="w-full rounded-full">
          <Link href="/sign-in">{t("backToSignIn")}</Link>
        </Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard state="confused" title={t("forgotTitle")} text={t("forgotText")}>
      {state === "failed" && (
        <Alert variant="destructive" className="mb-4" role="alert">
          <AlertDescription>{t("resetRequestFailed")}</AlertDescription>
        </Alert>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid gap-2">
          <Label htmlFor="email">{t("email")}</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" className="h-11 rounded-xl" />
        </div>
        <Button type="submit" size="lg" className="rounded-full" disabled={state === "busy"}>
          {state === "busy" && <Loader2 className="animate-spin" />}
          {t("sendResetLink")}
        </Button>
        <Link href="/sign-in" className="text-center text-sm font-semibold text-primary hover:underline">
          {t("backToSignIn")}
        </Link>
      </form>
    </AuthCard>
  );
}
