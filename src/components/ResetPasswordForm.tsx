"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { AuthCard } from "@/components/AuthCard";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";

export function ResetPasswordForm({ token }: { token: string }) {
  const t = useTranslations("auth");
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const newPassword = String(new FormData(e.currentTarget).get("password"));
    setState("busy");
    const { error } = await authClient.resetPassword({ newPassword, token });
    setState(error ? "failed" : "done");
  }

  if (state === "done") {
    return (
      <AuthCard state="success" title={t("resetDoneTitle")} text={t("resetDoneText")}>
        <Button asChild size="lg" className="w-full rounded-full">
          <Link href="/sign-in">{t("submitSignIn")}</Link>
        </Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard state="fixing" title={t("resetTitle")}>
      {state === "failed" && (
        <Alert variant="destructive" className="mb-4" role="alert">
          <AlertDescription>
            {t("resetExpired")}{" "}
            <Link href="/forgot-password" className="font-semibold underline">
              {t("requestNewLink")}
            </Link>
          </AlertDescription>
        </Alert>
      )}
      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <div className="grid gap-2">
          <Label htmlFor="password">{t("newPassword")}</Label>
          <Input id="password" name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className="h-11 rounded-xl" />
          <p className="text-xs text-muted-foreground">{t("passwordHint")}</p>
        </div>
        <Button type="submit" size="lg" className="rounded-full" disabled={state === "busy"}>
          {state === "busy" && <Loader2 className="animate-spin" />}
          {t("saveNewPassword")}
        </Button>
      </form>
    </AuthCard>
  );
}
