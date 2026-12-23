import Image from "next/image";
import type { Locale } from "@/i18n/locales";
import { cn } from "@/lib/utils";

/** A real screen of the app in the visitor's language and theme, made by scripts/landing-shots.mjs. Hidden ones are never loaded. */
export function Shot({ name, locale, alt, className }: { name: "test" | "reference"; locale: Locale; alt: string; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-t-[2rem] border-[6px] border-b-0 border-(--ink) bg-background shadow-xl dark:border-(--ink-raised)", className)}>
      {(["light", "dark"] as const).map((theme) => (
        <Image
          key={theme}
          src={`/landing/${name}-${locale}-${theme}.webp`}
          alt={alt}
          width={780}
          height={1040}
          sizes="340px"
          className={cn("h-auto w-full", theme === "light" ? "dark:hidden" : "hidden dark:block")}
        />
      ))}
    </div>
  );
}
