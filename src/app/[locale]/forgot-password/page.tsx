import type { Metadata } from "next";
import { connection } from "next/server";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AuthCard } from "@/components/AuthCard";
import { ForgotPasswordForm } from "@/components/ForgotPasswordForm";
import { canResetPassword } from "@/lib/email";

export async function generateMetadata({ params }: PageProps<"/[locale]/forgot-password">): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "auth" });
  return { title: t("forgotTitle"), robots: { index: false } };
}

export default async function ForgotPasswordPage({ params }: PageProps<"/[locale]/forgot-password">) {
  setRequestLocale((await params).locale);
  await connection(); // Email settings are read at request time, not baked into the build.
  const t = await getTranslations("auth");
  if (!canResetPassword()) return <AuthCard state="offline" title={t("resetUnavailableTitle")} text={t("resetUnavailableText")} />;
  return <ForgotPasswordForm />;
}
