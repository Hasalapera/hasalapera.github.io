import type { SkillGroup } from "../../lib/content/types";
import { SketchStack } from "../interactive/SketchStack";
import { SkillArtwork } from "./SkillArtwork";
import s from "./Skills.module.css";

// Repeat irregular pencil strokes in shelf coordinates, independent of screen size.
const strokes = Array.from({ length: 38 }, (_, i) => {
  const x = (i * 37) % 83, y = (i * 19) % 47;
  return `M${x} ${y}q5 -7 ${10 + i % 9} -${9 + i % 7}l-7 8`;
}).join("");

function Shelf() {
  const top = "M10 135 Q5 132 14 127 L247 8 Q257 3 270 6 L604 87 Q619 91 606 99 L389 216 Q378 223 361 219 Z";
  const edge = "M8 132 L8 157 Q8 163 16 165 L361 249 Q377 253 389 246 L606 128 Q613 124 613 116 L613 94 L375 204 Z";
  return <svg viewBox="0 0 620 256" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
    <path d={edge} fill="var(--paper)" />
    <path d={edge} fill="currentColor" opacity=".16" />
    <path d={edge} fill="url(#skill-hatch)" opacity=".64" />
    <path d="M374 212l1 38 237-128V94Z" fill="currentColor" opacity=".22" />
    <path d={top} fill="var(--paper)" />
    <path d={top} fill="url(#skill-hatch)" opacity=".24" />
    <path d={top} fill="url(#skill-light)" opacity=".18" />
    <g strokeWidth="1.3" opacity=".78">
      <path d={top} transform="translate(-1 2)" />
      <path d={edge} transform="translate(1 -2)" />
      <path d="M368 220l2 29m6-29-1 29m4-28-1 26M14 138l1 24m591-60 1 23" />
    </g>
  </svg>;
}

export function SkillsSection({ title, label, groups }: {
  title: string; label: string; groups: readonly SkillGroup[];
}) {
  if (!groups.length) return null;
  return <section id="skills" aria-labelledby="skills-title" className={s.section}>
    <svg width="0" height="0" className={s.defs} aria-hidden="true">
      <defs>
        <pattern id="skill-hatch" width="83" height="47" patternUnits="userSpaceOnUse">
          <path d={strokes} fill="none" stroke="var(--ink)" strokeWidth=".94" />
          <path d={strokes} transform="translate(-10 8)" fill="none" stroke="var(--ink)" strokeWidth=".65" />
        </pattern>
        <pattern id="skill-light" width="83" height="47" patternUnits="userSpaceOnUse">
          <path d={strokes} fill="none" stroke="var(--bg)" strokeWidth="1.1" />
        </pattern>
      </defs>
    </svg>
    <SketchStack heading={<h2 id="skills-title">{title}</h2>} label={label} shelf={<Shelf />}
      groups={groups.map(({id, title, skills}) => ({
        id, title, skills,
        artwork: <SkillArtwork title={title} names={skills.map(skill => skill.name)} />,
      }))} />
  </section>;
}
