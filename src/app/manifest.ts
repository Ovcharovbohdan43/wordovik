import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Wordovik",
    short_name: "Wordovik",
    description: "Английский для русско- и украиноязычных: грамматика, слова и разбор ошибок",
    // The proxy sends "/" to the learner's language and then to the dashboard.
    start_url: "/",
    display: "standalone",
    background_color: "#121318",
    theme_color: "#121318",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
