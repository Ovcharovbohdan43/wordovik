"use client";

import { Check, Loader2 } from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { LevelFox } from "@/modules/level-test/ui/LevelFox";
import { WORD_LEVELS, type WordLevel } from "../levels";

export function LevelPicker({ current, onPick }: { current: WordLevel | null; onPick: (level: WordLevel) => Promise<void> }) {
  const t = useTranslations("words");
  const [saving, setSaving] = useState<WordLevel | null>(null);
  return (
    <div role="radiogroup" aria-label={t("levelTitle")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {WORD_LEVELS.map((level, i) => {
        const selected = level === current;
        return (
          <motion.button
            key={level}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={saving !== null}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            whileHover={{ y: -3 }}
            onClick={async () => {
              setSaving(level);
              try {
                await onPick(level);
              } finally {
                setSaving(null);
              }
            }}
            className={cn(
              "relative flex flex-col items-start gap-1 rounded-2xl border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/60",
              selected && "border-primary ring-2 ring-primary/30",
            )}
          >
            <span className="flex w-full items-center justify-between">
              <span className="text-2xl font-extrabold text-primary">{level}</span>
              {saving === level ? (
                <Loader2 className="size-4 animate-spin text-muted-foreground" />
              ) : (
                selected && <Check className="size-4 text-primary" />
              )}
            </span>
            <LevelFox level={level} className="h-16" />
            <span className="font-bold">{t(`levels.${level}.name`)}</span>
            <span className="text-sm text-muted-foreground">{t(`levels.${level}.text`)}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
