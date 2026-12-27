"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { JourneyType, PortfolioLabels } from "../../lib/content/types";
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
  const [feedback, setFeedback] = useState<{ copied: boolean } | null>(null);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 2500);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(email);
      setFeedback({ copied: true });
    } catch {
      setFeedback({ copied: false });
    }
  }
  return <div className={s.email}>
    <span>{email}</span>
    <button type="button" aria-label={labels.copyEmail} onClick={copy}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>
      </svg>
    </button>
    <small role="status" aria-atomic="true">{feedback && <>
      {feedback.copied && <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
        <path d="m3 8 3 3 7-7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
      </svg>}
      {feedback.copied ? labels.copied : labels.copyFailed}
    </>}</small>
  </div>;
}
