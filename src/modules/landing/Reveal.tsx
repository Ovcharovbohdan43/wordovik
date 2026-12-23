"use client";

import { useEffect } from "react";

/**
 * Plays the animation of every [data-reveal] block when it scrolls into view (styles: landing.css).
 * The server HTML is complete and visible: only blocks below the screen are hidden, and only once this
 * script runs. Without scripts, or with reduced motion, the page simply stands still.
 */
export function Reveal() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let blocks: HTMLElement[] = [];
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        // Everything above the lower edge: a jump down the page passes blocks without ever showing them.
        for (const el of blocks) {
          if (el.dataset.state !== "wait" || el.getBoundingClientRect().top > window.innerHeight * 0.95) continue;
          el.dataset.state = "in";
          observer.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -12% 0px" },
    );
    blocks = [...document.querySelectorAll<HTMLElement>("[data-reveal]")].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
    for (const el of blocks) {
      el.dataset.state = "wait";
      observer.observe(el);
    }
    return () => {
      observer.disconnect();
      for (const el of blocks) delete el.dataset.state;
    };
  }, []);
  return null;
}
