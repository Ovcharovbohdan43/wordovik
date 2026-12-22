"use client";

import { useEffect } from "react";

/**
 * Last resort: the root layout itself failed, so there are no styles, theme or translations here.
 * Both languages are shown because the locale is unknown.
 */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <html lang="ru">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#121318", color: "#f3f4f6", fontFamily: "system-ui, sans-serif" }}>
        <title>Wordovik</title>
        <main style={{ maxWidth: 480, padding: 24, textAlign: "center" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- must not depend on the app runtime */}
          <img src="/mascot/states/fixing.webp" alt="" width={206} height={256} />
          <h1>Что-то сломалось, уже чиним</h1>
          <p lang="uk">Щось зламалося, вже лагодимо</p>
          <button
            onClick={() => retry()}
            style={{ marginTop: 16, padding: "12px 28px", border: 0, borderRadius: 999, background: "#ee6e6a", color: "#1a1c22", fontWeight: 700, fontSize: 16, cursor: "pointer" }}
          >
            Повторить / Повторити
          </button>
        </main>
      </body>
    </html>
  );
}
