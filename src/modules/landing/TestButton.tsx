import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

/** The one call to action of the landing page. */
export function TestButton({ className }: { className?: string }) {
  const t = useTranslations("landing");
  return (
    <Button asChild size="lg" className={cn("group h-14 rounded-full px-9 text-base font-bold transition-[scale,background-color] hover:scale-[1.03] active:scale-[0.98]", className)}>
      <Link href="/level">
        {t("cta")} <ArrowRight className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </Link>
    </Button>
  );
}
