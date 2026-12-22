import type { Metadata } from "next";
import Image from "next/image";
import { publicPage } from "@/lib/seo";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, BookOpen, Languages, MessageSquareText } from "lucide-react";
import { TryIt } from "@/modules/demo/TryIt";
import { Stagger, StaggerItem } from "@/components/motion";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const FEATURES = [
  { icon: Languages, title: "featureTranslateTitle", text: "featureTranslateText" },
  { icon: MessageSquareText, title: "featureFeedbackTitle", text: "featureFeedbackText" },
  { icon: BookOpen, title: "featureReferenceTitle", text: "featureReferenceText" },
] as const;

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return publicPage(locale, "", { title: t("title"), description: t("lead") });
}

export default async function LandingPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("landing");
  return (
    <Stagger className="flex flex-col gap-16 py-6 lg:py-12">
      <section className="grid items-center gap-10 md:grid-cols-[1.2fr_1fr]">
        <StaggerItem>
          <span className="inline-flex rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-foreground">
            {t("eyebrow")}
          </span>
          <h1 className="mt-4 text-4xl font-extrabold leading-[1.05] sm:text-5xl lg:text-6xl">{t("title")}</h1>
          <p className="mt-5 max-w-xl text-lg text-muted-foreground">{t("lead")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="group rounded-full px-7 shadow-md shadow-primary/20">
              <Link href="/sign-up">
                {t("cta")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="rounded-full px-7">
              <Link href="/reference">{t("secondary")}</Link>
            </Button>
          </div>
        </StaggerItem>
        <StaggerItem className="relative mx-auto w-full max-w-[15rem] md:max-w-sm">
          <div className="absolute inset-10 rounded-full bg-brand/20 blur-3xl" />
          <Image src="/mascot/fox.png" alt="" width={360} height={463} priority className="relative mx-auto drop-shadow-xl" />
        </StaggerItem>
      </section>
      <StaggerItem>
        <TryIt />
      </StaggerItem>
      <section className="grid gap-4 sm:grid-cols-3">
        {FEATURES.map((f) => (
          <StaggerItem key={f.title}>
            <div className="h-full rounded-3xl border bg-card p-6 shadow-sm">
              <span className="flex size-11 items-center justify-center rounded-2xl bg-accent">
                <f.icon className="size-5 text-primary" aria-hidden="true" />
              </span>
              <h2 className="mt-4 text-lg font-bold">{t(f.title)}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{t(f.text)}</p>
            </div>
          </StaggerItem>
        ))}
      </section>
    </Stagger>
  );
}
