"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw, SkipBack, SkipForward } from "lucide-react";
import { useTranslations } from "next-intl";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LibraryVideo, Phonetics, PreparedCue } from "../types";
import { SentenceTranslation, WordLookup, Words } from "./WordLookup";

const SPEEDS = [0.5, 0.75, 1] as const;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const textOf = (cue: PreparedCue) => cue.parts.map((p) => p.text).join("");

/** The line being said, or the last one said: it stays on the screen so there is time to tap a word. */
export function cueAt(cues: readonly PreparedCue[], time: number): number {
  let at = -1;
  for (let i = 0; i < cues.length && cues[i]!.start <= time + 0.05; i++) at = i;
  return at;
}

function fillTrack(video: HTMLVideoElement, cues: readonly PreparedCue[]) {
  // A repeated call must not add a second track: tracks cannot be removed.
  const track = video.textTracks[0] ?? video.addTextTrack("subtitles", "English", "en");
  // The lines of a disabled track cannot be read.
  track.mode = "hidden";
  if (!track.cues?.length) for (const c of cues) track.addCue(new VTTCue(c.start, c.end, textOf(c)));
}

function setTrackShown(video: HTMLVideoElement, shown: boolean) {
  const track = video.textTracks[0];
  if (track) track.mode = shown ? "showing" : "hidden";
}

/** A video with its subtitles as text: tap a word, repeat a line, jump by the transcript. */
export function VideoPlayer({ video, cues, sentences, phonetics }: { video: LibraryVideo; cues: PreparedCue[]; sentences: string[]; phonetics: Phonetics }) {
  const t = useTranslations("library.player");
  const ref = useRef<HTMLVideoElement>(null);
  const listRef = useRef<HTMLOListElement>(null);
  const resume = useRef(false);
  const [current, setCurrent] = useState(-1);
  const [speed, setSpeed] = useState<number>(1);
  const [failed, setFailed] = useState(false);

  // The server sends the video tag ready to load: it may fail before React listens for errors.
  useEffect(() => {
    const el = ref.current;
    if (el && el.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) setFailed(true);
  }, []);

  // In full screen the page is hidden, so the browser draws the same subtitles over the picture.
  useEffect(() => {
    const el = ref.current;
    if (!el?.addTextTrack || typeof VTTCue === "undefined") return;
    fillTrack(el, cues);
    const update = () => setTrackShown(el, document.fullscreenElement === el);
    update();
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, [cues]);

  // Keeps the current line in view inside the list only: the page itself must not jump.
  useEffect(() => {
    const list = listRef.current;
    const item = list?.children[current] as HTMLElement | undefined;
    if (list && item) list.scrollTo?.({ top: item.offsetTop - list.clientHeight / 2 + item.clientHeight / 2, behavior: "smooth" });
  }, [current]);

  const jump = useCallback(
    (index: number) => {
      const el = ref.current;
      const cue = cues[Math.min(Math.max(index, 0), cues.length - 1)];
      if (!el || !cue) return;
      el.currentTime = cue.start;
      setCurrent(cues.indexOf(cue));
      void el.play()?.catch(() => undefined);
    },
    [cues],
  );

  const pause = useCallback(() => {
    const el = ref.current;
    if (el && !el.paused) {
      resume.current = true;
      el.pause();
    }
  }, []);

  // The video waits while a word is being read about and goes on by itself, if it was playing.
  const onCard = useCallback(
    (open: boolean) => {
      if (open) return pause();
      if (resume.current) void ref.current?.play()?.catch(() => undefined);
      resume.current = false;
    },
    [pause],
  );

  const line = cues[current];
  const lineSentences = line ? [...new Set(line.parts.filter((p) => p.text.trim()).map((p) => p.sentence))] : [];
  return (
    <WordLookup sentences={sentences} phonetics={phonetics} onOpenChange={onCard}>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-3">
          <video
            ref={ref}
            controls
            playsInline
            preload="metadata"
            poster={video.poster}
            className="aspect-video w-full rounded-3xl bg-black"
            aria-label={video.title}
            onTimeUpdate={(e) => setCurrent(cueAt(cues, e.currentTarget.currentTime))}
            onPlay={() => setFailed(false)}
            data-testid="video"
          >
            {video.sources.map((s, i) => (
              // The browser reports an error on the last source when none of them could be played.
              <source key={s.src} src={s.src} type={s.type} media={s.media} onError={i === video.sources.length - 1 ? () => setFailed(true) : undefined} />
            ))}
          </video>
          {failed && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{t("failed")}</AlertDescription>
            </Alert>
          )}

          <div className="flex min-h-32 flex-col items-center justify-center gap-3 rounded-3xl border bg-card p-4 text-center" data-testid="subtitle">
            {line ? (
              <>
                <p lang="en" className="text-xl leading-relaxed font-semibold sm:text-2xl">
                  {line.parts.map((p, i) => (
                    <Words key={i} text={p.text} sentence={p.sentence} />
                  ))}
                </p>
                <SentenceTranslation
                  key={current}
                  sentence={lineSentences.map((s) => sentences[s]).join(" ")}
                  onStart={() => ref.current?.pause()}
                />
              </>
            ) : (
              <p className="text-muted-foreground">{t("hint")}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            <Button variant="outline" size="icon" className="rounded-full" aria-label={t("previous")} title={t("previous")} onClick={() => jump(current - 1)}>
              <SkipBack />
            </Button>
            <Button variant="outline" className="rounded-full" onClick={() => jump(current)}>
              <RotateCcw /> {t("repeat")}
            </Button>
            <Button variant="outline" size="icon" className="rounded-full" aria-label={t("next")} title={t("next")} onClick={() => jump(current + 1)}>
              <SkipForward />
            </Button>
            <div role="group" aria-label={t("speed")} className="flex gap-1">
              {SPEEDS.map((s) => (
                <Button
                  key={s}
                  variant={speed === s ? "default" : "ghost"}
                  size="sm"
                  className="rounded-full tabular-nums"
                  aria-pressed={speed === s}
                  onClick={() => {
                    setSpeed(s);
                    if (ref.current) ref.current.playbackRate = s;
                  }}
                >
                  {s}x
                </Button>
              ))}
            </div>
          </div>
        </div>

        <section aria-labelledby="transcript-title" className="flex min-w-0 flex-col">
          <h2 id="transcript-title" className="mb-2 text-lg font-bold">
            {t("transcript")}
          </h2>
          <ol ref={listRef} className="relative flex max-h-96 flex-col gap-0.5 overflow-y-auto rounded-3xl border bg-card p-2 lg:max-h-[34rem]" data-testid="transcript">
            {cues.map((c, i) => (
              <li key={i} aria-current={i === current ? "true" : undefined} className={cn("flex items-baseline gap-2 rounded-xl px-2 py-1", i === current && "bg-secondary")}>
                <button
                  type="button"
                  aria-label={t("playFrom", { time: clock(c.start) })}
                  onClick={() => jump(i)}
                  className="shrink-0 rounded-md font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {clock(c.start)}
                </button>
                <span lang="en">
                  {c.parts.map((p, j) => (
                    <Words key={j} text={p.text} sentence={p.sentence} tabStop={false} />
                  ))}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </WordLookup>
  );
}
