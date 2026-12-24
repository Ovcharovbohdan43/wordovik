import type { Metadata } from "next";
import { ChevronLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { findVideo, loadCues, VIDEOS } from "@/content/library/videos";
import { LOCALES, type Locale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { publicPage } from "@/lib/seo";
import { LevelBadge } from "@/modules/grammar/ui/LevelBadge";
import { phoneticsFor } from "@/modules/library/phonetics";
import { prepareCues } from "@/modules/library/text";
import { VideoPlayer } from "@/modules/library/ui/VideoPlayer";

type Props = PageProps<"/[locale]/library/videos/[id]">;

export function generateStaticParams() {
  return LOCALES.flatMap((locale) => VIDEOS.map((v) => ({ locale, id: v.id })));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const video = findVideo(id);
  return video ? publicPage(locale, `/library/videos/${id}`, { title: video.title, description: video.about[locale as Locale] }) : {};
}

export default async function VideoPage({ params }: Props) {
  const { locale, id } = (await params) as { locale: Locale; id: string };
  const video = findVideo(id);
  if (!video) notFound();
  setRequestLocale(locale);
  const t = await getTranslations("library");
  const cues = await loadCues(id);
  return (
    <article>
      <Link href="/library" className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ChevronLeft className="size-4" /> {t("back")}
      </Link>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h1 lang="en" className="text-3xl font-extrabold">
          {video.title}
        </h1>
        <LevelBadge level={video.level} />
      </div>
      <p className="mt-2 mb-5 max-w-3xl text-muted-foreground">
        {video.about[locale]} {t("tapHintVideo")}
      </p>
      <VideoPlayer video={video} {...prepareCues(cues)} phonetics={phoneticsFor(cues.map((c) => c.text))} />
      <p className="mt-6 text-xs text-muted-foreground">
        {t("source")}:{" "}
        <a href={video.sourceUrl} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-foreground">
          {video.credit}
        </a>
        , {video.license}.
      </p>
    </article>
  );
}
