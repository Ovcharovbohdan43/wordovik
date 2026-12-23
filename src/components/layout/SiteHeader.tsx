"use client";

import { useTranslations } from "next-intl";
import { motion } from "motion/react";
import { Link, usePathname } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import { TranslatorButton } from "@/modules/translator/ui/TranslatorButton";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { MobileNav } from "./MobileNav";
import { isActive, NAV_ITEMS } from "./nav-items";
import { ThemeToggle } from "./ThemeToggle";
import { UserMenu } from "./UserMenu";

/**
 * Client component: the session is read in the browser, so server-rendered pages
 * (reference) stay static and cacheable at the CDN.
 */
export function SiteHeader() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { data: session, isPending } = authClient.useSession();
  const items = NAV_ITEMS.filter((i) => (i.guest ? !session && !isPending : !i.auth || session));

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/75 backdrop-blur-xl supports-[backdrop-filter]:bg-background/60">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center gap-2 px-4 max-[359px]:gap-1 sm:px-6">
        <MobileNav items={items} />
        <Link href={session ? "/dashboard" : "/"} className="flex items-center rounded-full md:mr-4">
          <span className="text-lg font-extrabold tracking-tight">Wordovik</span>
        </Link>

        <nav aria-label={t("menu")} className="hidden items-center gap-1 md:flex">
          {items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                  active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="nav-active-pill"
                    className="absolute inset-0 -z-10 rounded-full bg-secondary"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                  />
                )}
                {t(item.labelKey)}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-1.5 max-[359px]:gap-1">
          {session && <TranslatorButton />}
          {/* With an account there are more buttons: on a phone the language is in the menu instead. */}
          <div className={cn(session && "max-[479px]:hidden")}>
            <LocaleSwitcher />
          </div>
          {/* No room on the narrowest phones: the theme is in the menu. */}
          <div className="max-[359px]:hidden">
            <ThemeToggle />
          </div>
          {!isPending && <UserMenu user={session?.user ?? null} />}
        </div>
      </div>
    </header>
  );
}
