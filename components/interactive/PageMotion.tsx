"use client";

import { useEffect } from "react";
import { animate, inView } from "motion";
import { motionPolicy } from "../../lib/content/motion";
import type { AnimationSettings } from "../../lib/content/types";

// Server HTML always starts visible. Only animate elements as they enter.
export function PageMotion({ settings }: { settings: AnimationSettings }) {
  useEffect(() => {
    if (!window.matchMedia || !Element.prototype.animate) return;
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const running = new Set<ReturnType<typeof animate>>();
    let disconnect: (() => void) | undefined;
    const revealed = new Set<Element>();
    const seen = new WeakSet<Element>();

    function stop() {
      disconnect?.();
      for (const effect of running) effect.cancel();
      running.clear();
      for (const element of revealed) element.removeAttribute("data-entered");
      revealed.clear();
    }

    function start(initial = false) {
      stop();
      const policy = motionPolicy(settings, media.matches);
      if (!policy.enabled) return;
      function enter(element: Element, hero = false) {
        if (seen.has(element) || element.matches(":focus-within") || element.querySelector("input")) return;
        seen.add(element);
        const effect = animate(element, {
          opacity: [hero ? 0.72 : 0.55, 1],
          transform: [hero ? "translateY(8px)" : "translateY(14px)", "none"],
        }, { duration: policy.durationMs / 1000, ease: [0.22, 1, 0.36, 1] });
        running.add(effect);
        effect.then(() => running.delete(effect));
      }
      const hero = document.querySelector("[data-hero-title]");
      if (initial && policy.heroTransition && hero && !location.hash && !window.scrollY) enter(hero, true);
      if (policy.scrollReveal && "IntersectionObserver" in window) {
        const targets = document.querySelectorAll(
          "main > section:not(#home, #skills) > div, main > div, main > img, main [data-reveal], main section h2"
        );
        disconnect = inView(targets, element => {
          if (!element.matches("[data-reveal], h2")) {
            enter(element);
            return;
          }
          if (seen.has(element) || element.matches(":focus-within")) return;
          seen.add(element);
          revealed.add(element);
          element.setAttribute("data-entered", "");
        });
      }
    }

    start(true);
    const change = () => start();
    media.addEventListener("change", change);
    return () => {
      media.removeEventListener("change", change);
      stop();
    };
  }, [settings]);
  return null;
}
