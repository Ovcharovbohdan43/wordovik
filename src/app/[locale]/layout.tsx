import "../globals.css";
import type { Metadata, Viewport } from "next";
import { Manrope } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers";
import { ThemeScript } from "@/components/theme/ThemeScript";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { ServiceWorker } from "@/components/ServiceWorker";
import { siteUrl } from "@/lib/seo";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { Translator } from "@/modules/translator/ui/Translator";
import { WeeklyReportPrompt } from "@/modules/reports/ui/WeeklyReportPrompt";

const manrope = Manrope({ subsets: ["latin", "cyrillic", "cyrillic-ext"], variable: "--font-manrope", display: "swap" });

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#dcd7d1" },
    { media: "(prefers-color-scheme: dark)", color: "#121318" },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "home" });
  return { metadataBase: new URL(siteUrl()), title: { default: t("title"), template: `%s | Wordovik` } };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  return (
    // suppressHydrationWarning: the init script sets the theme class on <html> before React hydrates.
    <html lang={locale} className={manrope.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body className="min-h-dvh bg-background">
        <NextIntlClientProvider>
          <Providers>
            <SiteHeader />
            <main className="mx-auto w-full max-w-6xl px-4 pb-16 pt-6 sm:px-6 lg:pt-10">{children}</main>
            <SiteFooter />
            <WeeklyReportPrompt />
            <Translator />
            <ServiceWorker />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
