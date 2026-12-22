import Image from "next/image";
import { cn } from "@/lib/utils";
import type { CefrLevel } from "../levels";

/** Natural sizes of the pictures cut by scripts/cut-mascots.mjs. */
const SIZES = {
  test: { A1: [288, 356], A2: [302, 370], B1: [326, 382], B2: [280, 379], C1: [288, 376], C2: [330, 383] },
  levels: { A1: [309, 308], A2: [308, 316], B1: [347, 328], B2: [348, 337], C1: [354, 345], C2: [357, 363] },
} as const;

/** `levels`: the badge of a level; `test`: the fox that asks questions of that level. Decorative, the level is always written next to it. */
export function LevelFox({ level, set = "levels", className, priority }: { level: CefrLevel; set?: keyof typeof SIZES; className?: string; priority?: boolean }) {
  const [width, height] = SIZES[set][level];
  return (
    <Image
      src={`/mascot/${set}/${level.toLowerCase()}.webp`}
      alt=""
      width={width}
      height={height}
      priority={priority}
      data-fox={`${set}-${level}`}
      className={cn("h-10 w-auto shrink-0 object-contain", className)}
    />
  );
}
