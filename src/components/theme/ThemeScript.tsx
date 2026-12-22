"use client";

import { useSyncExternalStore } from "react";
import { THEME_INIT_SCRIPT } from "./script";

const noopSubscribe = () => () => {};

/**
 * The pre-paint theme script exists only in the server HTML. During hydration React reuses that
 * node; afterwards (and whenever the root layout is rebuilt on the client, e.g. on a language
 * switch) this renders nothing, so React never creates a <script> element, which it cannot run
 * and warns about. After such a rebuild ThemeSync re-applies the theme before paint.
 */
export function ThemeScript() {
  const isServerHtml = useSyncExternalStore(
    noopSubscribe,
    () => false,
    () => true,
  );
  return isServerHtml ? <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} /> : null;
}
