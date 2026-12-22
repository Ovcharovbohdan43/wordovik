"use client";

import { useEffect, useRef } from "react";
import { authClient } from "@/lib/auth/client";
import type { GrammarPageId } from "../catalog";

/**
 * Invisible marker at the end of a reference page: once a signed-in learner scrolls to it,
 * the page counts as read today (daily theory goal on the dashboard). Pages stay static.
 */
export function ReadTracker({ page }: { page: GrammarPageId }) {
  const { data: session } = authClient.useSession();
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!session || !el || sent.current || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting) || sent.current) return;
      sent.current = true;
      observer.disconnect();
      void fetch("/api/reference/read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page }),
        keepalive: true,
      }).catch(() => {
        sent.current = false;
      });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [session, page]);

  return <div ref={ref} aria-hidden="true" data-testid="read-tracker" className="h-px" />;
}
