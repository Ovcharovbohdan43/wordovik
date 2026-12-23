import { cn } from "@/lib/utils";

/**
 * Slow light behind the content (styles: landing.css). Decorative, without scripts.
 * `page` spreads over the first screen, `ink` lights up a dark block: the block needs its own stacking context.
 */
export function Aurora({ tone, className }: { tone: "page" | "ink"; className?: string }) {
  return (
    <div aria-hidden="true" className={cn("aurora pointer-events-none absolute -z-10 overflow-hidden", `aurora-${tone}`, className)}>
      <span className="aurora-a" />
      <span className="aurora-b" />
      <span className="aurora-c" />
    </div>
  );
}
