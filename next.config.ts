import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  // PGlite ships WASM and must not be bundled into server chunks.
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  // Browsers must see a new service worker at once.
  headers: async () => [{ source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] }],
  // E2E builds into its own folder, so it can run next to a normal dev server.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
};

export default withNextIntl(nextConfig);
