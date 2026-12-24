"use client";

import { useState } from "react";
import Image from "next/image";
import { BookOpen, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { LevelBadge } from "@/modules/grammar/ui/LevelBadge";
import { WORD_LEVELS, type WordLevel } from "@/modules/words/levels";

interface Item {
  id: string;
  level: WordLevel;
  title: string;
  about: string;
}
export type TextItem = Item & { words: number; minutes: number };
export type VideoItem = Item & { poster: string; minutes: number };

const CARD = "group flex h-full flex-col overflow-hidden rounded-3xl border bg-card shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md";

export function LibraryHome({ texts, videos }: { texts: TextItem[]; videos: VideoItem[] }) {
  const t = useTranslations("library");
  const [level, setLevel] = useState<WordLevel | null>(null);
  const fits = (i: Item) => level === null || i.level === level;
  const shownTexts = texts.filter(fits);
  const shownVideos = videos.filter(fits);
  return (
    <>
      <div role="group" aria-label={t("filter")} className="mt-6 flex flex-wrap gap-2">
        {[null, ...WORD_LEVELS].map((l) => (
          <Button key={l ?? "all"} size="sm" variant={level === l ? "default" : "outline"} className="rounded-full" aria-pressed={level === l} onClick={() => setLevel(l)}>
            {l ?? t("all")}
          </Button>
        ))}
      </div>

      <section aria-labelledby="videos-title" className="mt-8">
        <h2 id="videos-title" className="text-2xl font-bold">
          {t("videos")}
        </h2>
        <p className="mt-1 text-muted-foreground">{t("videosText")}</p>
        {shownVideos.length === 0 && <p className="mt-4 rounded-3xl border border-dashed p-6 text-center text-muted-foreground">{t("noVideos")}</p>}
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shownVideos.map((v) => (
            <li key={v.id}>
              <Link href={`/library/videos/${v.id}`} className={CARD}>
                <span className="relative block aspect-video bg-muted">
                  <Image src={v.poster} alt="" fill sizes="(min-width: 1024px) 350px, (min-width: 640px) 50vw, 100vw" className="object-cover" />
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex size-12 items-center justify-center rounded-full bg-black/60 text-white transition-transform group-hover:scale-110">
                      <Play className="ml-0.5 size-5" aria-hidden="true" />
                    </span>
                  </span>
                </span>
                <CardText item={v} meta={t("minutes", { count: v.minutes })} />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="texts-title" className="mt-12">
        <h2 id="texts-title" className="text-2xl font-bold">
          {t("texts")}
        </h2>
        <p className="mt-1 text-muted-foreground">{t("textsText")}</p>
        <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shownTexts.map((x) => (
            <li key={x.id}>
              <Link href={`/library/texts/${x.id}`} className={CARD}>
                <CardText item={x} meta={`${t("words", { count: x.words })}, ${t("minutes", { count: x.minutes })}`} icon />
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}

function CardText({ item, meta, icon }: { item: Item; meta: string; icon?: boolean }) {
  return (
    <span className="flex flex-1 flex-col gap-1.5 p-4">
      <span className="flex items-center gap-2">
        <LevelBadge level={item.level} />
        <span className="text-xs text-muted-foreground">{meta}</span>
        {icon && <BookOpen className="ml-auto size-4 text-muted-foreground" aria-hidden="true" />}
      </span>
      <span lang="en" className="text-lg leading-snug font-bold">
        {item.title}
      </span>
      <span className="text-sm text-muted-foreground">{item.about}</span>
    </span>
  );
}
