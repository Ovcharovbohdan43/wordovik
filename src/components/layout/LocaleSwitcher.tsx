"use client";

import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { LOCALES } from "@/i18n/locales";
import { cn } from "@/lib/utils";

const LABEL = { ru: "RU", uk: "UA" } as const;

export function LocaleSwitcher() {
  const pathname = usePathname();
  const current = useLocale();
  const t = useTranslations("common");
  return (
    <div role="group" aria-label={t("language")} className="flex rounded-full bg-muted p-0.5 text-xs font-semibold">
      {LOCALES.map((locale) => (
        <Link
          key={locale}
          href={pathname}
          locale={locale}
          aria-current={locale === current ? "true" : undefined}
          className={cn(
            "rounded-full px-2.5 py-1.5 transition-colors",
            locale === current ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {LABEL[locale]}
        </Link>
      ))}
    </div>
  );
}
