"use client";

import { Volume2 } from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/badge";
import type { SessionWord } from "../types";
import { pronounce } from "./speech";

/** Word, transcription, part of speech and a pronunciation button. */
export function WordHeader({ word, size = "lg" }: { word: SessionWord; size?: "lg" | "md" }) {
  const t = useTranslations("words");
  const posKey = `pos.${word.pos}` as const;
  return (
    <div className="flex flex-col items-center text-center">
      <div className="flex items-center gap-3">
        <h2 lang="en" className={size === "lg" ? "text-5xl font-extrabold sm:text-6xl" : "text-4xl font-extrabold"}>
          {word.lemma}
        </h2>
        <motion.button
          type="button"
          whileTap={{ scale: 0.88 }}
          onClick={() => pronounce(word.lemma, word.audioUrl)}
          aria-label={t("listen")}
          className="flex size-11 items-center justify-center rounded-full bg-accent text-accent-foreground transition-colors hover:bg-primary hover:text-primary-foreground"
        >
          <Volume2 className="size-5" />
        </motion.button>
      </div>
      <div className="mt-2 flex items-center gap-2">
        {word.phonetic && <span className="font-mono text-lg text-muted-foreground">{word.phonetic}</span>}
        <Badge variant="secondary">{t.has(posKey) ? t(posKey) : word.pos}</Badge>
      </div>
    </div>
  );
}

export function AudioCredit({ word }: { word: SessionWord }) {
  const t = useTranslations("words");
  if (!word.audioUrl) return null;
  const text = word.audioLicense ? t("audioCredit", { license: word.audioLicense }) : t("dictionaryCredit");
  return word.audioSourceUrl ? (
    <a href={word.audioSourceUrl} target="_blank" rel="noreferrer" className="text-[11px] text-muted-foreground hover:underline">
      {text}
    </a>
  ) : (
    <span className="text-[11px] text-muted-foreground">{text}</span>
  );
}
