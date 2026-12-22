"use client";

import { Volume2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { pronounce } from "@/modules/words/ui/speech";

/** Reads an English sentence aloud with the browser's own voice: free and without a request. */
export function SpeakButton({ text, className }: { text: string; className?: string }) {
  const t = useTranslations("common");
  return (
    <Button type="button" variant="ghost" size="icon" className={className ?? "size-9 shrink-0 rounded-full"} aria-label={t("listen")} title={t("listen")} onClick={() => pronounce(text, null)}>
      <Volume2 className="size-4.5" aria-hidden="true" />
    </Button>
  );
}
