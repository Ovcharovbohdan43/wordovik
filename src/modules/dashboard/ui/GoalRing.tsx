"use client";

import { useEffect, useId } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { AnimatedNumber } from "@/components/motion";
import { Link } from "@/i18n/navigation";

interface GoalRingProps {
  done: number;
  goal: number;
  /** Shown under the ring and read out with the progress. */
  label: string;
  /** Full accessible name of the progress bar, e.g. "Daily goal: Trainer". */
  ariaLabel: string;
  /** Unit after the goal inside the ring, e.g. "answers". */
  unit: string;
  /** A small line under the label (e.g. reviews done today). */
  caption?: string;
  href: string;
  tone?: "primary" | "blue" | "green";
  testId?: string;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const R = 46;
const C = 54;
/** How far ahead of the tip (in radians) the overlap shadow falls. */
const SHADOW_LEAD = 0.07;

/**
 * Daily progress ring; the whole ring links to the section it counts.
 * The ring is shaded like a tube. Past the goal it keeps going: the next lap
 * runs over the full one and its tip casts a shadow, like an activity ring.
 */
export function GoalRing({ done, goal, label, ariaLabel, unit, caption, href, tone = "primary", testId }: GoalRingProps) {
  const laps = goal > 0 ? done / goal : 0;
  const progress = Math.min(1, laps);
  // Share of the lap currently being drawn on top of the full ring(s).
  const overflow = laps > 1 ? laps - Math.floor(laps) || 1 : 0;
  const id = useId().replace(/:/g, "");
  const stroke = tone === "blue" ? "stroke-brand-blue" : tone === "green" ? "stroke-success" : "stroke-primary";
  return (
    <Link
      href={href}
      className="group flex flex-col items-center gap-1.5 rounded-3xl p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      data-testid={testId}
    >
      <div
        className="relative size-28 transition-transform group-hover:scale-[1.03] sm:size-32"
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={goal}
        aria-valuenow={Math.min(done, goal)}
      >
        <svg viewBox="0 0 108 108" className="size-full -rotate-90">
          <defs>
            {/* Dark edges and a soft highlight along the middle make the band read as a tube. */}
            <radialGradient id={`${id}-tube`} gradientUnits="userSpaceOnUse" cx={C} cy={C} r={R + 5}>
              <stop offset="0.8" stopColor="#000" stopOpacity="0.22" />
              <stop offset="0.86" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.89" stopColor="#fff" stopOpacity="0.22" />
              <stop offset="0.93" stopColor="#fff" stopOpacity="0" />
              <stop offset="1" stopColor="#000" stopOpacity="0.25" />
            </radialGradient>
            <filter id={`${id}-blur`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="1.8" />
            </filter>
          </defs>
          <circle cx={C} cy={C} r={R} fill="none" strokeWidth="10" className="stroke-muted" />
          <motion.circle
            cx={C}
            cy={C}
            r={R}
            fill="none"
            strokeWidth="10"
            strokeLinecap="round"
            className={stroke}
            initial={{ pathLength: 0 }}
            animate={{ pathLength: progress }}
            transition={{ duration: 1.1, ease: EASE, delay: 0.2 }}
          />
          {overflow > 0 && (
            <OverflowLap overflow={overflow} stroke={stroke} blurId={`${id}-blur`} testId={testId} />
          )}
          <circle cx={C} cy={C} r={R} fill="none" strokeWidth="10" stroke={`url(#${id}-tube)`} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-3xl font-extrabold leading-none">
            <AnimatedNumber value={done} />
          </span>
          <span className="mt-1 text-xs font-medium text-muted-foreground">
            / {goal} {unit}
          </span>
        </div>
      </div>
      <span className="text-sm font-semibold">{label}</span>
      {caption && <span className="text-xs text-muted-foreground">{caption}</span>}
    </Link>
  );
}

/** The lap past the goal, with a shadow just ahead of its tip that follows it as it grows. */
function OverflowLap({
  overflow,
  stroke,
  blurId,
  testId,
}: {
  overflow: number;
  stroke: string;
  blurId: string;
  testId?: string;
}) {
  const length = useMotionValue(0);
  const shadowX = useTransform(length, (v) => C + R * Math.cos(v * 2 * Math.PI + SHADOW_LEAD));
  const shadowY = useTransform(length, (v) => C + R * Math.sin(v * 2 * Math.PI + SHADOW_LEAD));
  // Hidden until the lap starts, so it doesn't sit on the ring during the delay.
  const shadowOpacity = useTransform(length, [0, 0.03], [0, 0.6]);
  useEffect(() => {
    const controls = animate(length, overflow, { duration: 0.9, ease: EASE, delay: 1.2 });
    return () => controls.stop();
  }, [length, overflow]);
  return (
    <g data-testid={testId ? `${testId}-overflow` : undefined}>
      <motion.circle cx={shadowX} cy={shadowY} r="5" fill="#000" opacity={shadowOpacity} filter={`url(#${blurId})`} />
      <motion.circle
        cx={C}
        cy={C}
        r={R}
        fill="none"
        strokeWidth="10"
        strokeLinecap="round"
        className={stroke}
        style={{ pathLength: length }}
      />
    </g>
  );
}
