"use client";

import { useEffect, useState } from "react";
import type { SectionId } from "../lib/content/types";
import { activeSectionAt, type PageEdge } from "./activeSection";

function pageEdge(): PageEdge {
  if (window.scrollY <= 0) return "top";
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1) {
    return "bottom";
  }
}

export function useActiveSection(
  sectionIds: readonly SectionId[],
  enabled: boolean,
): SectionId | undefined {
  const [active, setActive] = useState<SectionId>();

  useEffect(() => {
    const targets = enabled ? sectionIds.flatMap(id => {
      const element = document.getElementById(id);
      return element ? [{ id, element }] : [];
    }) : [];

    if (!targets.length) {
      setActive(undefined);
      return;
    }

    let observer: IntersectionObserver | undefined;
    let line: number;
    let edge: PageEdge;
    let current: SectionId | undefined | null = null;
    let disposed = false;

    // A notification may describe just one crossing. Sample all cached targets
    // together so callback entry order and section height cannot change the result.
    function sync() {
      if (disposed) return;
      edge = pageEdge();
      const positions = targets.map(({ id, element }) => ({
        id, top: element.getBoundingClientRect().top,
      }));
      const next = activeSectionAt(positions, line, edge);
      if (current !== next) {
        current = next;
        setActive(next);
      }
    }

    function observe() {
      observer?.disconnect();
      const height = window.innerHeight;
      line = Math.max(1, Math.round(height * 0.45));
      if (typeof IntersectionObserver === "function") {
        // One pixel ending at the original 45% activation point.
        observer = new IntersectionObserver(sync, {
          rootMargin: `${1 - line}px 0px ${line - height}px 0px`,
          threshold: 0,
        });
        for (const { element } of targets) observer.observe(element);
      }
      sync();
    }

    function onScroll() {
      // A short first or last section may never cross the observation band.
      // Only read section rectangles on edge transitions or as an API fallback.
      if (!observer || edge !== pageEdge()) sync();
    }

    observe();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", observe);
    window.addEventListener("pageshow", sync);
    window.addEventListener("hashchange", sync);
    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", observe);
      window.removeEventListener("pageshow", sync);
      window.removeEventListener("hashchange", sync);
    };
  }, [sectionIds, enabled]);

  return active;
}
