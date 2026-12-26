"use client";

import { useActiveSection } from "../../hooks/useActiveSection";
import { sectionHref, type NavigationItem } from "../../lib/content/navigation";
import type { RenderedSectionId } from "../sections/SectionRenderer";
import { ThemeToggle } from "../interactive/ThemeToggle";
import { Icon } from "../shared/Icons";
import s from "../../app/page.module.css";

interface StudioRailProps {
  readonly items: readonly NavigationItem<RenderedSectionId>[];
  readonly sectionIds: readonly RenderedSectionId[];
  readonly themeLabel: string;
}

export function StudioRail({ items, sectionIds, themeLabel }: StudioRailProps) {
  const active = useActiveSection(sectionIds, items.length > 0);
  const Rail = items.length ? "nav" : "div";

  return (
    <Rail className={s.rail}>
      {items.map(({ id, navigationLabel }) => (
        <a
          key={id}
          href={sectionHref(id)}
          aria-label={navigationLabel}
          title={navigationLabel}
          aria-current={active === id ? "location" : undefined}
        >
          <Icon id={id} />
          <span>{navigationLabel}</span>
        </a>
      ))}
      <ThemeToggle label={themeLabel} />
    </Rail>
  );
}
