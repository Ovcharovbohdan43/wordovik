"use client";

import { useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Plays a recording. In the test it can be heard `limit` times, as in an exam; the parent counts the `plays`. */
export function ClipPlayer({ src, limit, plays = 0, onPlay }: { src: string; limit?: number; plays?: number; onPlay?: () => void }) {
  const t = useTranslations("level");
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  /** Stopped in the middle: it goes on without using up another play. */
  const [paused, setPaused] = useState(false);
  const [failed, setFailed] = useState(false);
  const left = limit === undefined ? Infinity : limit - plays;

  async function toggle() {
    const el = audio.current;
    if (!el) return;
    if (playing) return el.pause();
    try {
      setFailed(false);
      await el.play();
      if (!paused) onPlay?.();
    } catch {
      setFailed(true);
    }
  }

  return (
    <div>
      <audio
        ref={audio}
        src={src}
        preload="auto"
        onPlay={() => {
          setPlaying(true);
          setPaused(false);
        }}
        onPause={(e) => {
          setPlaying(false);
          setPaused(!e.currentTarget.ended);
        }}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" size={limit === undefined ? "sm" : "lg"} variant="outline" className="rounded-full px-5" disabled={left <= 0 && !playing && !paused} onClick={toggle}>
          {playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
          {playing ? t("pause") : t("listen")}
        </Button>
        {limit !== undefined && <span className="text-sm text-muted-foreground">{t("playsLeft", { count: left })}</span>}
      </div>
      {failed && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {t("audioFailed")}
        </p>
      )}
    </div>
  );
}
