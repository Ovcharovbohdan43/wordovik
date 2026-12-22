"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { StatusScreen } from "@/components/StatusScreen";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("status");
  useEffect(() => console.error(error), [error]);
  const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : null;
  return (
    <StatusScreen state="fixing" title={t("errorTitle")} text={t("errorText")}>
      <Button size="lg" className="rounded-full px-7" onClick={() => retry()}>
        {t("retry")}
      </Button>
      <Button asChild size="lg" variant="outline" className="rounded-full px-7">
        <Link href="/">{t("toHome")}</Link>
      </Button>
      {digest && <p className="w-full text-xs text-muted-foreground">{t("errorCode", { code: digest })}</p>}
    </StatusScreen>
  );
}
