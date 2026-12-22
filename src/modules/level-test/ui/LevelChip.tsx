"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { CefrLevel } from "../levels";
import { LevelFox } from "./LevelFox";

/** The learner's level with its fox; leads to the level page. */
export function LevelChip({ level }: { level: CefrLevel }) {
  const t = useTranslations("level");
  return (
    <Link
      href="/level"
      data-testid="user-level"
      className="inline-flex items-center gap-2.5 rounded-full border bg-card py-1 pl-1.5 pr-4 shadow-sm transition-colors hover:border-primary/60"
    >
      <LevelFox level={level} className="size-12" />
      <span className="flex flex-col leading-tight">
        <span className="text-xs text-muted-foreground">{t("yours")}</span>
        <span className="text-sm font-bold">
          {level}, {t(`names.${level}`)}
        </span>
      </span>
    </Link>
  );
}

/** Shown until the level is known. */
export function LevelInvite() {
  const t = useTranslations("level");
  return (
    <Link
      href="/level"
      data-testid="level-invite"
      className="flex items-center gap-4 rounded-3xl border border-brand-blue/40 bg-brand-blue/10 p-4 transition-colors hover:border-brand-blue sm:px-6"
    >
      <LevelFox set="test" level="A2" className="h-24 sm:h-28" />
      <span className="min-w-0">
        <span className="block text-lg font-extrabold">{t("inviteTitle")}</span>
        <span className="mt-1 block text-sm text-muted-foreground">{t("inviteText")}</span>
        <span className="mt-2 block text-sm font-bold underline underline-offset-4">{t("begin")}</span>
      </span>
    </Link>
  );
}
