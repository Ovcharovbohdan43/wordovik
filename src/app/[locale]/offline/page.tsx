import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { StatusScreen } from "@/components/StatusScreen";
import { Button } from "@/components/ui/button";

export async function generateMetadata({ params }: PageProps<"/[locale]/offline">): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "status" });
  return { title: t("offlineTitle"), robots: { index: false } };
}

/** Shown by the service worker when a page is not available without a connection. */
export default async function OfflinePage({ params }: PageProps<"/[locale]/offline">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("status");
  return (
    <StatusScreen state="offline" title={t("offlineTitle")} text={t("offlineText")}>
      {/* A plain link: a client-side transition needs the network, a page load is answered by the service worker. */}
      <Button asChild size="lg" className="rounded-full px-7">
        <a href={`/${locale}/reference`}>{t("toReference")}</a>
      </Button>
    </StatusScreen>
  );
}
