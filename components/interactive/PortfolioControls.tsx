"use client";

import { useState, type ReactNode } from "react";
import type { JourneyType, PortfolioLabels, SkillGroup } from "../../lib/content/types";
import s from "../sections/Portfolio.module.css";

export function JourneyFilters({ entries, labels }: {
  entries: { id: string; type: JourneyType; content: ReactNode }[];
  labels: Pick<PortfolioLabels, JourneyType | "all">;
}) {
  const [selected, select] = useState<JourneyType | "all">("all");
  const options = (["all", "education", "experience"] as const)
    .filter(key => key === "all" || entries.some(entry => entry.type === key));
  return <>
    <div className={s.actions}>
      {options.map(key => <button key={key} aria-pressed={selected === key} onClick={() => select(key)}>{labels[key]}</button>)}
    </div>
    <div className={s.timeline}>
      {entries.map(item => <div key={item.id} hidden={selected !== "all" && selected !== item.type}>{item.content}</div>)}
    </div>
  </>;
}

export function Skills({ groups, example }: {
  groups: (Pick<SkillGroup, "id" | "title" | "skills"> & { artwork: ReactNode })[];
  example: string;
}) {
  const [selected, select] = useState<string | null>(groups[0]?.id);
  return <div className={s.stack}>
    {groups.map(group => {
      const active = group.id === selected;
      const panel = "skills-" + group.id;
      return <div className={s.layer} key={group.id}>
        <button onClick={() => select(active ? null : group.id)} aria-expanded={active} aria-controls={panel}>
          {group.artwork}<span>{group.title}</span>
        </button>
        <dl id={panel} hidden={!active}>
          {group.skills.map(skill => <div key={skill.id}><dt>{skill.name}</dt><dd><em>{example}</em> {skill.example}</dd></div>)}
        </dl>
      </div>;
    })}
  </div>;
}

export function Certificates({ items }: {
  items: { id: string; title: string; detail: string; preview: ReactNode }[];
}) {
  const [current, select] = useState(items.find(item => item.preview)?.id);
  return <div className={s.certs}>
    {items.map(({ id, title, detail, preview }) => {
      const name = <><strong>{title}</strong><small>{detail}</small></>;
      if (!preview) return <div key={id} className={s.certName}>{name}</div>;
      const active = current === id;
      return <div key={id}>
        <button className={s.certName} aria-expanded={active} aria-controls={"cert-"+id}
          onClick={() => select(active ? undefined : id)}>{name}</button>
        <div className={s.preview} id={"cert-"+id} hidden={!active}>{preview}</div>
      </div>;
    })}
  </div>;
}

export function CopyEmail({ email, labels }: {
  email: string; labels: Pick<PortfolioLabels, "copyEmail" | "copied" | "copyFailed">;
}) {
  const [message, setMessage] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setMessage(labels.copied);
    } catch {
      setMessage(labels.copyFailed);
    }
  }
  return <div className={s.email}>
    <span>{email}</span>
    <button aria-label={labels.copyEmail} title={labels.copyEmail} onClick={copy}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>
      </svg>
    </button>
    <small role="status">{message}</small>
  </div>;
}
