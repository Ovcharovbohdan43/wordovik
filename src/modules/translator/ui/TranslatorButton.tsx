"use client";

import { ArrowLeftRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { openTranslator } from "./api";

export function TranslatorButton() {
  const t = useTranslations("translator");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={t("open")} onClick={() => openTranslator()}>
          <ArrowLeftRight className="size-[18px]" />
        </Button>
      </TooltipTrigger>
      <TooltipContent>{t("openHint")}</TooltipContent>
    </Tooltip>
  );
}
