import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { getSessionUser } from "@/lib/auth/server";
import { tensesForLevel } from "@/modules/level-test/levels";
import { getTestedLevel } from "@/modules/level-test/service";
import { isTenseId } from "@/modules/tenses/tenses";
import { Trainer } from "@/modules/translation-tenses/ui/Trainer";
import { getTrainerState } from "@/modules/translation-tenses/trainer-state";
import { getDb } from "@/lib/db";

export async function generateMetadata({ params }: PageProps<"/[locale]/train">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "train" });
  return { title: t("title") };
}

export default async function TrainPage({ params, searchParams }: PageProps<"/[locale]/train">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = await getSessionUser();
  if (!user) return redirect({ href: "/sign-in", locale });

  const raw = (await searchParams).tenses;
  const fromQuery = (typeof raw === "string" ? raw.split(",") : []).filter(isTenseId);
  const db = await getDb();
  const [state, level, t] = await Promise.all([getTrainerState(db, user.id), getTestedLevel(db, user.id), getTranslations("train")]);
  // A link with ?tenses= wins; otherwise continue with the tenses practised last; a first visit gets those of the tested level.
  const initial = fromQuery.length
    ? fromQuery
    : state.recentTenses.length
      ? state.recentTenses
      : tensesForLevel(level);

  return (
    <>
      <h1 className="mb-4 text-3xl font-extrabold tracking-[-0.03em] sm:mb-6 sm:text-4xl">{t("title")}</h1>
      <Trainer initialTenses={initial} initialState={state} fromLink={fromQuery.length > 0} userId={user.id} />
    </>
  );
}
