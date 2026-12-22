"use client";

import { MotionConfig } from "motion/react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeSync } from "@/components/theme/theme";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    // Honors the OS "reduce motion" setting for every animation in the app.
    <MotionConfig reducedMotion="user">
      <ThemeSync />
      <TooltipProvider delayDuration={150}>{children}</TooltipProvider>
    </MotionConfig>
  );
}
