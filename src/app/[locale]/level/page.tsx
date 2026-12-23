import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getSessionUser } from "@/lib/auth/server";
import { getDb } from "@/lib/db";
import { publicPage } from "@/lib/seo";
import { LEVEL_TEST_LENGTH } from "@/modules/level-test/plan";
import { getLastResult } from "@/modules/level-test/service";
import { LevelTest } from "@/modules/level-test/ui/LevelTest";

export async function generateMetadata({ params }: PageProps<"/[locale]/level">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "level" });
  return publicPage(locale, "/level", { title: t("guest.metaTitle"), description: t("guest.metaDescription") });
}

/** The licence of the recordings asks to name their authors. */
const Credit = ({ href, children }: { href: string; children: React.ReactNode }) => (
  <a href={href} target="_blank" rel="noreferrer" className="underline underline-offset-2">
    {children}
  </a>
);

export default async function LevelPage({ params }: PageProps<"/[locale]/level">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  const t = await getTranslations("level");
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-6 text-3xl font-extrabold">{t(user ? "title" : "guest.title")}</h1>
      {!user && <p className="-mt-3 mb-6 text-lg text-muted-foreground">{t("guest.lead")}</p>}
      <LevelTest length={LEVEL_TEST_LENGTH} guest={!user} last={user && (await getLastResult(await getDb(), user.id))} />
      <p className="mt-8 text-xs text-muted-foreground">
        {t.rich("credits", {
          fleurs: (c) => <Credit href="https://huggingface.co/datasets/google/fleurs">{c}</Credit>,
          them: (c) => <Credit href="https://tatoeba.org/en/audio/of/Them">{c}</Credit>,
          rul: (c) => <Credit href="https://tatoeba.org/en/audio/of/rul">{c}</Credit>,
          cc: (c) => <Credit href="https://creativecommons.org/licenses/by/4.0/">{c}</Credit>,
        })}{" "}
        {t("voiceNote")}
      </p>
    </div>
  );
}
