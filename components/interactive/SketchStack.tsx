"use client";

import { useState, type ReactNode } from "react";
import type { SkillGroup } from "../../lib/content/types";
import s from "../sections/Skills.module.css";

type Layer = Pick<SkillGroup, "id" | "title" | "skills"> & { artwork: ReactNode };
type Choice = { group: string; skill: string };

export function SketchStack({ groups, heading, label, shelf }: {
  groups: Layer[]; heading: ReactNode; label: string; shelf: ReactNode;
}) {
  const [selected, select] = useState<Choice>();
  const [hover, preview] = useState<Choice>();
  const committed = groups.find(group => group.id === selected?.group) ?? groups[0];
  const choice = hover ?? selected;
  const current = groups.find(g => g.id === choice?.group) ?? groups[0];
  const active = current.skills.find(item => item.id === choice?.skill) ?? current.skills[0];

  return <div className={s.layout}>
    <div className={s.copy}>
      {heading}
      <p className={s.script}>{label}</p>
      <div aria-live="polite" aria-atomic="true" id="skill-detail">
        <div key={JSON.stringify([current.id, active.id])} className={s.detail}>
          <h3>{active.name}</h3>
          <p>{active.example}</p>
        </div>
      </div>
    </div>
    <div className={s.stack} onKeyDown={event => {
      if (event.key === "Escape") preview(undefined);
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-shelf]"));
      const index = buttons.findIndex(button => button === event.target);
      if (index < 0) return;
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      buttons[(index + step + buttons.length) % buttons.length].focus();
    }}>
      {groups.map((group, index) => {
        const chosen = group === committed;
        const pinned = (chosen && group.skills.find(item => item.id === selected?.skill)) || group.skills[0];
        function controls(skill = pinned) {
          const target = { group: group.id, skill: skill.id };
          return {
            "aria-controls": "skill-detail",
            "aria-pressed": chosen && skill === pinned,
            onClick: () => { select(target); preview(undefined); },
            onPointerEnter: (event: React.PointerEvent) => {
              if (event.pointerType === "mouse") preview(target);
            },
            onPointerLeave: () => preview(undefined),
            onPointerCancel: () => preview(undefined),
            onFocus: () => preview(undefined),
          };
        }
        return <div className={s.row} data-reveal="shelf" key={group.id} style={{ zIndex: groups.length - index }} data-current={group === current}>
          <button type="button" data-shelf="" className={s.plate} {...controls()} aria-label={group.title}>
            <span className={s.drawing} aria-hidden="true">
              {shelf}
              <span className={s.art}>{group.artwork}</span>
            </span>
          </button>
          <svg className={s.leader} viewBox="0 0 140 90" aria-hidden="true">
            <path d="M6 82C70 65 52 12 135 9" fill="none" stroke="currentColor" strokeWidth="2.8" strokeDasharray="7 6" strokeLinecap="round" />
            <circle cx="7" cy="82" r="7" fill="var(--ink)" stroke="var(--bg)" strokeWidth="2" />
          </svg>
          <div className={s.names}>
            <button type="button" className={s.title} {...controls()}>{group.title}</button>
            <div className={s.options}>
              {group.skills.map(item => <button type="button" key={item.id} {...controls(item)}
                data-active={item === active}>{item.name}</button>)}
            </div>
          </div>
        </div>;
      })}
    </div>
  </div>;
}
