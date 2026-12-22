import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/components/AuthCard";
import { ResetPasswordForm } from "@/components/ResetPasswordForm";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "auth" });
  // The address holds a one-time token: keep it out of indexes and Referer headers.
  return { title: t("resetTitle"), robots: { index: false }, referrer: "no-referrer" };
}

export default async function ResetPasswordPage({ params, searchParams }: PageProps<"/[locale]/reset-password">) {
  setRequestLocale((await params).locale);
  const { token } = await searchParams;
  if (typeof token === "string" && token) return <ResetPasswordForm token={token} />;
  const t = await getTranslations("auth");
  return (
    <AuthCard state="confused" title={t("resetTitle")} text={t("resetExpired")}>
      <Button asChild size="lg" className="w-full rounded-full">
        <Link href="/forgot-password">{t("requestNewLink")}</Link>
      </Button>
    </AuthCard>
  );
}
