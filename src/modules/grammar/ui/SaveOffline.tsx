"use client";

import { useEffect, useState } from "react";
import { CircleCheck, Download, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Same names as in public/sw.js. */
const PAGES = "wordovik-pages-v1";
const ASSETS = "wordovik-assets-v1";
const PARALLEL = 4;

/** Stores reference pages for reading without a connection. Shown only where the service worker can serve them. */
export function SaveOffline({ paths }: { paths: string[] }) {
  const t = useTranslations("reference");
  const [state, setState] = useState<"hidden" | "idle" | "saving" | "saved" | "failed">("hidden");
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator) || !("caches" in window)) return;
    let active = true;
    void navigator.serviceWorker.ready.then(async () => {
      const cache = await caches.open(PAGES);
      const stored = await Promise.all(paths.map((p) => cache.match(p)));
      if (active) setState(stored.every(Boolean) ? "saved" : "idle");
    });
    return () => {
      active = false;
    };
  }, [paths]);

  async function save() {
    setState("saving");
    setDone(0);
    try {
      const [pages, assets] = await Promise.all([caches.open(PAGES), caches.open(ASSETS)]);
      const queue = [...paths];
      const worker = async () => {
        for (let path = queue.shift(); path; path = queue.shift()) {
          const res = await fetch(path);
          if (!res.ok) throw new Error(`${path}: ${res.status}`);
          await pages.put(path, res.clone());
          const files = new Set((await res.text()).match(/\/_next\/static\/[^"'\\\s)<>]+\.(?:js|css|woff2)/g) ?? []);
          for (const file of files) if (!(await assets.match(file))) await assets.add(file);
          setDone((n) => n + 1);
        }
      };
      await Promise.all(Array.from({ length: PARALLEL }, worker));
      setState("saved");
    } catch {
      setState("failed");
    }
  }

  if (state === "hidden") return null;
  if (state === "saved") {
    return (
      <p role="status" className="mt-4 flex items-center gap-2 text-sm font-medium text-success">
        <CircleCheck className="size-4" aria-hidden="true" /> {t("offlineSaved")}
      </p>
    );
  }
  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <Button variant="outline" size="sm" className="rounded-full" onClick={save} disabled={state === "saving"}>
        {state === "saving" ? <Loader2 className="animate-spin" /> : <Download />}
        {state === "saving" ? t("offlineSaving", { done, total: paths.length }) : t("offlineSave")}
      </Button>
      {state === "failed" && (
        <span role="alert" className="text-sm text-destructive">
          {t("offlineFailed")}
        </span>
      )}
    </div>
  );
}
