import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

const PRIVATE = ["dashboard", "train", "words", "progress", "reports", "offline", "reset-password", "forgot-password"];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/*/reference/*/test", ...PRIVATE.map((p) => `/*/${p}`)] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
