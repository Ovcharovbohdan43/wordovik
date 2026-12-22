import Image from "next/image";
import { cn } from "@/lib/utils";

/** Fox pictures cut by scripts/cut-mascots.mjs: natural sizes, transparent background. */
const STATES = {
  /** Page not found. */
  confused: [315, 385],
  /** Search or filter without results. */
  searching: [330, 370],
  /** Something broke on our side. */
  fixing: [308, 382],
  /** Finished, goal reached. */
  success: [290, 380],
  /** Nothing to do now, come back later. */
  waiting: [246, 382],
  /** No internet connection. */
  offline: [347, 354],
} as const;

export type MascotState = keyof typeof STATES;

/** Decorative: the text next to it always says the same thing, so screen readers skip the picture. */
export function Mascot({ state, className, priority }: { state: MascotState; className?: string; priority?: boolean }) {
  const [width, height] = STATES[state];
  return (
    <Image
      src={`/mascot/states/${state}.webp`}
      alt=""
      width={width}
      height={height}
      priority={priority}
      // The service worker keeps the original file: the optimizer needs a connection.
      unoptimized={state === "offline"}
      data-mascot={state}
      className={cn("h-40 w-auto shrink-0", className)}
    />
  );
}
