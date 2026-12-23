import Image from "next/image";
import { HeroQuestion } from "./HeroQuestion";

const FOX = { src: "/mascot/landing/hero.webp", width: 696, height: 996, sizes: "(min-width: 1024px) 270px, 210px" } as const;

/** Cuts of the picture (px of the file): the lower legs move on their own. The pieces overlap a little at the shins. */
const cut = (...points: Array<[number, number]>) => ({
  clipPath: `polygon(${points.map(([x, y]) => `${((x / FOX.width) * 100).toFixed(2)}% ${((y / FOX.height) * 100).toFixed(2)}%`).join(",")})`,
});
const BODY = cut([0, 0], [696, 0], [696, 800], [305, 800], [305, 760], [0, 760]);
const LEFT_LEG = cut([0, 750], [300, 750], [295, 850], [268, 900], [262, 996], [0, 996]);
const RIGHT_LEG = cut([305, 790], [696, 790], [696, 996], [262, 996], [268, 900], [295, 850], [305, 800]);

/**
 * The fox sits on the ledge of the question card. --over is the part of the picture below the seat.
 * The shadow is the same picture in black, cut by the card, so it falls on the card only.
 */
export function HeroCard() {
  return (
    <div className="hero-card relative mx-auto w-full max-w-md px-4 pb-4 sm:px-6 sm:pb-6 [--fox:210px] [--over:calc(var(--fox)*0.43)] lg:[--fox:270px]">
      {/* The stage: lower than the ears, so the fox stands out of it. */}
      <div aria-hidden="true" className="ink stage absolute inset-x-0 bottom-0 top-[calc(var(--fox)*0.3)] rounded-[2rem] lg:rounded-[2.5rem]" />
      <div className="fox-drop pointer-events-none relative z-10 -mb-(--over) ml-auto mr-4 w-(--fox)">
        <div className="fox-mood">
          <div className="fox-sway relative">
            <Image {...FOX} alt="" className="fox-leg-l absolute inset-0 h-auto w-full" style={LEFT_LEG} />
            <Image {...FOX} alt="" className="fox-leg-r absolute inset-0 h-auto w-full" style={RIGHT_LEG} />
            <Image {...FOX} alt="" priority className="relative h-auto w-full" style={BODY} />
          </div>
        </div>
      </div>
      <div className="relative overflow-hidden rounded-3xl border bg-card p-5 pt-[calc(var(--over)+0.75rem)] shadow-lg sm:p-6 sm:pt-[calc(var(--over)+0.75rem)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute inset-x-0 top-0 h-5 border-b bg-[color-mix(in_oklch,var(--card),var(--foreground)_9%)] shadow-md dark:bg-[color-mix(in_oklch,var(--card),var(--foreground)_16%)]" />
          <div className="fox-shade">
            <Image
              {...FOX}
              alt=""
              className="absolute right-1 h-auto w-(--fox) max-w-none opacity-30 blur-[7px] brightness-0 [top:calc(var(--over)-var(--fox)*1.431+12px)] dark:opacity-70"
            />
            {/* Where the body and the hand touch the ledge. */}
            <div className="absolute right-[calc(1rem+var(--fox)*0.05)] top-1 h-3 w-[calc(var(--fox)*0.74)] rounded-full bg-black/45 blur-[5px] dark:bg-black/80" />
          </div>
        </div>
        <div className="relative">
          <HeroQuestion />
        </div>
      </div>
    </div>
  );
}
