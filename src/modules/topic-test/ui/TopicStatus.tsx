"use client";

import { createContext, useContext, useEffect, useState, type ComponentProps, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { authClient } from "@/lib/auth/client";
import { cn } from "@/lib/utils";
import type { GrammarPageId } from "@/modules/grammar/catalog";
import type { TopicStatuses } from "../types";
import { fetchTopicStatuses } from "./api";

export type TopicStatus = "learned" | "inProgress" | null;

const StatusContext = createContext<TopicStatuses | null>(null);

/** Loads the learner's marks once for all topic cards below. Guests and offline readers see plain cards. */
export function TopicStatusProvider({ children }: { children: ReactNode }) {
  const { data: session } = authClient.useSession();
  const userId = session?.user.id;
  const [loaded, setLoaded] = useState<{ userId: string; statuses: TopicStatuses } | null>(null);
  useEffect(() => {
    if (!userId) return;
    let active = true;
    fetchTopicStatuses()
      .then((statuses) => active && setLoaded({ userId, statuses }))
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userId]);
  return <StatusContext value={loaded && loaded.userId === userId ? loaded.statuses : null}>{children}</StatusContext>;
}

export function useTopicStatus(id: GrammarPageId): TopicStatus {
  const s = useContext(StatusContext);
  return s?.learned.includes(id) ? "learned" : s?.inProgress.includes(id) ? "inProgress" : null;
}

const FRAME = {
  learned: "border-success ring-1 ring-success",
  inProgress: "border-brand-blue ring-1 ring-brand-blue dark:border-sky-400 dark:ring-sky-400",
} as const;

export function StatusLabel({ status, className }: { status: Exclude<TopicStatus, null>; className?: string }) {
  const t = useTranslations("reference.status");
  const Icon = status === "learned" ? Check : ArrowUpRight;
  return (
    <span className={cn("flex items-center gap-1 text-xs font-semibold", status === "learned" ? "text-success" : "text-brand-blue dark:text-sky-300", className)}>
      <Icon className="size-3.5" aria-hidden="true" /> {t(status)}
    </span>
  );
}

/** Link to a topic with a green frame when it is learned and a blue one while it is being studied. */
export function TopicLink({ topic, className, children, ...props }: { topic: GrammarPageId } & Omit<ComponentProps<typeof Link>, "href">) {
  const status = useTopicStatus(topic);
  return (
    <Link href={`/reference/${topic}`} data-status={status ?? undefined} className={cn(className, status && FRAME[status])} {...props}>
      {children}
    </Link>
  );
}

/** Text version of the frame, so the status does not depend on colour alone. */
export function TopicStatusLabel({ topic }: { topic: GrammarPageId }) {
  const status = useTopicStatus(topic);
  return status && <StatusLabel status={status} className="mt-1.5" />;
}

export function StatusSummary({ total }: { total: number }) {
  const s = useContext(StatusContext);
  const t = useTranslations("reference.status");
  if (!s) return null;
  return (
    <div data-testid="status-summary" className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm">
      <span className="flex items-center gap-2">
        <span className="size-3.5 rounded border-2 border-success" aria-hidden="true" />
        {t("learnedCount", { count: s.learned.length, total })}
      </span>
      <span className="flex items-center gap-2">
        <span className="size-3.5 rounded border-2 border-brand-blue dark:border-sky-400" aria-hidden="true" />
        {t("inProgressCount", { count: s.inProgress.length })}
      </span>
      <span className="text-muted-foreground">{t("rule")}</span>
    </div>
  );
}

/** Invitation to the test at the end of an article. */
export function TestInvite({ topic }: { topic: GrammarPageId }) {
  return (
    <TopicStatusProvider>
      <Invite topic={topic} />
    </TopicStatusProvider>
  );
}

function Invite({ topic }: { topic: GrammarPageId }) {
  const status = useTopicStatus(topic);
  const t = useTranslations("reference.test");
  return (
    <section data-testid="test-invite" className={cn("mt-12 flex flex-col gap-4 rounded-3xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between", status && FRAME[status])}>
      <div>
        {status && <StatusLabel status={status} className="mb-1" />}
        <h2 className="text-xl font-bold">{t(status === "learned" ? "learnedTitle" : "inviteTitle")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("inviteText")}</p>
      </div>
      <Button asChild size="lg" variant={status === "learned" ? "outline" : "default"} className="shrink-0 rounded-full px-8">
        <Link href={`/reference/${topic}/test`} prefetch={false}>
          {t(status === "learned" ? "again" : "start")} <ArrowRight aria-hidden="true" />
        </Link>
      </Button>
    </section>
  );
}
