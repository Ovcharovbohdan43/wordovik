"use client";

import { ChartNoAxesColumn, House, LogOut } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useRouter } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import type { CefrLevel } from "@/modules/level-test/levels";
import { fetchLevel } from "@/modules/level-test/ui/api";
import { LevelFox } from "@/modules/level-test/ui/LevelFox";
import { initials } from "./initials";

export function UserMenu({ user }: { user: { name: string; email: string } | null }) {
  const t = useTranslations("nav");
  const tl = useTranslations("level");
  const router = useRouter();
  /** undefined: not known yet. Asked on every opening, so a fresh test result shows at once. */
  const [level, setLevel] = useState<CefrLevel | null>();
  const loadLevel = () =>
    fetchLevel()
      .then((r) => setLevel(r.level))
      .catch(() => {});

  if (!user) {
    return (
      <Button asChild size="sm" className="rounded-full px-4">
        <Link href="/sign-in">{t("signIn")}</Link>
      </Button>
    );
  }

  return (
    <DropdownMenu onOpenChange={(open) => void (open && loadLevel())}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={`${t("account")}: ${initials(user.name, user.email)}`}>
          <Avatar className="size-9 ring-2 ring-brand/40">
            <AvatarFallback className="bg-accent text-xs font-bold text-accent-foreground">
              {initials(user.name, user.email)}
            </AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="font-normal">
          <div className="truncate text-sm font-semibold">{user.name}</div>
          <div className="truncate text-xs text-muted-foreground">{user.email}</div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {level !== undefined && (
          <DropdownMenuItem asChild>
            <Link href="/level" data-testid="menu-level">
              {level ? <LevelFox level={level} className="size-8" /> : <LevelFox set="test" level="A2" className="size-8" />}
              {level ? `${tl("yours")}: ${level}` : tl("inviteTitle")}
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/dashboard">
            <House /> {t("dashboard")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/progress">
            <ChartNoAxesColumn /> {t("progress")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onSelect={async () => {
            await authClient.signOut();
            router.push("/");
            router.refresh();
          }}
        >
          <LogOut /> {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
