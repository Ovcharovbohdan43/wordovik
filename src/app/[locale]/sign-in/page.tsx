import { setRequestLocale } from "next-intl/server";
import { AuthForm } from "@/components/AuthForm";

export default async function SignInPage({ params }: PageProps<"/[locale]/sign-in">) {
  setRequestLocale((await params).locale);
  return <AuthForm mode="sign-in" />;
}
