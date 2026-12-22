"use client";

import { useEffect } from "react";

/** Registers public/sw.js. Production only: in development it would serve stale code. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch((err) => console.error("Service worker:", err));
  }, []);
  return null;
}
