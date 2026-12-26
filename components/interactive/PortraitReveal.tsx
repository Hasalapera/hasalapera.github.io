"use client";

import { useEffect, useRef, type ReactNode } from "react";
import s from "../../app/page.module.css";

export function PortraitReveal({ photo, sketch }: { photo: ReactNode; sketch: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const portrait = ref.current;
    const hero = portrait?.closest("section");
    if (!portrait || !hero || !window.matchMedia) return;

    const tracking = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");
    let frame = 0;
    let x = 0;
    const reset = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      portrait.style.removeProperty("--split");
    };
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || !tracking.matches || !document.documentElement.hasAttribute("data-hover")) return;
      x = event.clientX;
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const { left, width } = hero.getBoundingClientRect();
        if (width <= 1) return;
        // The last addressable pixel is one pixel inside the right edge.
        const split = Math.max(0, Math.min(100, (x - left) / (width - 1) * 100));
        portrait.style.setProperty("--split", split + "%");
      });
    };

    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", reset);
    hero.addEventListener("pointercancel", reset);
    window.addEventListener("blur", reset);
    tracking.addEventListener("change", reset);
    return () => {
      reset();
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", reset);
      hero.removeEventListener("pointercancel", reset);
      window.removeEventListener("blur", reset);
      tracking.removeEventListener("change", reset);
    };
  }, []);

  return (
    <div ref={ref} className={s.portrait}>
      <div>{photo}</div>
      <div aria-hidden="true">{sketch}</div>
    </div>
  );
}
