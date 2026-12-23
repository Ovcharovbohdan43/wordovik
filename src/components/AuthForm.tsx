"use client";

import Image from "next/image";
import { useState } from "react";
import { Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import { claimGuestRun } from "@/modules/level-test/ui/guest-run";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const t = useTranslations("auth");
  const locale = useLocale();
  const router = useRouter();
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const isSignUp = mode === "sign-up";

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    setBusy(true);
    setError(false);
    const { error } = isSignUp
      ? await authClient.signUp.email({ email, password, name: String(form.get("name")), uiLocale: locale, callbackURL: `/${locale}/dashboard` })
      : await authClient.signIn.email({ email, password });
    if (error) {
      setBusy(false);
      setError(true);
      return;
    }
    await claimGuestRun({ isNew: isSignUp });
    setBusy(false);
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center py-6">
      {/* The fox peeks over the card: its body ends on row 603 of 652 (603 px wide), so the
          bottom 49/652 of the picture, the paws, overlaps the card's top edge. */}
      <div className="relative z-10 w-[220px]" style={{ marginBottom: "calc(-220px * 49 / 603)" }}>
        <Image src="/mascot/fox-peek.png" alt="" width={603} height={652} priority className="block h-auto w-full" />
      </div>
      <Card className="w-full rounded-3xl">
        <CardHeader className="pt-4 text-center">
          <CardTitle className="text-2xl font-extrabold">{isSignUp ? t("signUpTitle") : t("signInTitle")}</CardTitle>
          <CardDescription>Wordovik</CardDescription>
        </CardHeader>
        <CardContent>
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertDescription>{t("failed")}</AlertDescription>
            </Alert>
          )}
          <form onSubmit={onSubmit} className="flex flex-col gap-4">
            {isSignUp && (
              <div className="grid gap-2">
                <Label htmlFor="name">{t("name")}</Label>
                <Input id="name" name="name" required autoComplete="name" className="h-11 rounded-xl" />
              </div>
            )}
            <div className="grid gap-2">
              <Label htmlFor="email">{t("email")}</Label>
              <Input id="email" name="email" type="email" required autoComplete="email" className="h-11 rounded-xl" />
            </div>
            <div className="grid gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <Label htmlFor="password">{t("password")}</Label>
                {!isSignUp && (
                  <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
                    {t("forgot")}
                  </Link>
                )}
              </div>
              <Input
                id="password"
                name="password"
                type="password"
                required
                minLength={8}
                autoComplete={isSignUp ? "new-password" : "current-password"}
                className="h-11 rounded-xl"
              />
              {isSignUp && <p className="text-xs text-muted-foreground">{t("passwordHint")}</p>}
            </div>
            <Button type="submit" size="lg" className="mt-2 rounded-full" disabled={busy}>
              {busy && <Loader2 className="animate-spin" />}
              {isSignUp ? t("submitSignUp") : t("submitSignIn")}
            </Button>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isSignUp ? t("haveAccount") : t("noAccount")}{" "}
            <Link href={isSignUp ? "/sign-in" : "/sign-up"} className="font-semibold text-primary hover:underline">
              {isSignUp ? t("submitSignIn") : t("submitSignUp")}
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
