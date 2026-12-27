"use client";

import { useEffect, useRef, useState } from "react";
import type { ThemeMode } from "../../lib/content/types";
import { darkQuery, isThemeMode, resolveThemeMode, storageKey } from "../../lib/theme/theme";
import { Icon } from "../shared/Icons";
import s from "../../app/page.module.css";

interface ThemeToggleProps {
  readonly label: string;
}

export function ThemeToggle({ label }: ThemeToggleProps) {
  const [mode, setMode] = useState<ThemeMode>("light");
  const chosen = useRef(false);

  useEffect(() => {
    const root = document.documentElement;
    const configured = root.dataset.themeDefault;
    const preference = configured === "system" || isThemeMode(configured) ? configured : "light";
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey);
    } catch {
      // A blocked read leaves the site default in effect.
    }

    let system: MediaQueryList | undefined;
    if (preference === "system" && !isThemeMode(saved)) {
      try {
        system = window.matchMedia?.(darkQuery);
      } catch {
        // No system signal. The resolver falls back to light.
      }
    }

    function sync() {
      if (chosen.current) return;
      const resolved = resolveThemeMode(preference, saved, system?.matches ? "dark" : "light");
      root.dataset.theme = resolved;
      setMode(resolved);
    }
    sync();
    system?.addEventListener("change", sync);
    return () => system?.removeEventListener("change", sync);
  }, []);

  function applyTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    chosen.current = true;
    document.documentElement.dataset.theme = next;
    setMode(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // The explicit choice still applies for this page when writes are blocked.
    }
  }

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    const root = document.documentElement;
    if (!document.startViewTransition || !root.hasAttribute("data-motion") ||
        window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      applyTheme();
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    root.style.setProperty("--theme-x", rect.left + rect.width / 2 + "px");
    root.style.setProperty("--theme-y", rect.top + rect.height / 2 + "px");
    root.classList.add("changing-theme");
    const transition = document.startViewTransition(applyTheme);
    transition.finished.finally(() => {
      root.classList.remove("changing-theme");
      root.style.removeProperty("--theme-x");
      root.style.removeProperty("--theme-y");
    });
  }

  return (
    <button className={s.theme} aria-pressed={mode === "dark"} aria-label={label} onClick={toggle}>
      <Icon id="theme" />
      <Icon id="sun" />
    </button>
  );
}
