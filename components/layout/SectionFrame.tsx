import type { ReactNode } from "react";
import type { SectionId } from "../../lib/content/types";
import s from "./SectionFrame.module.css";

interface SectionFrameProps {
  readonly id: Exclude<SectionId, "home">;
  readonly title: string;
  readonly children: ReactNode;
  readonly wide?: boolean;
  readonly artwork?: ReactNode;
}

export function SectionFrame({ id, title, children, wide, artwork }: SectionFrameProps) {
  const heading = id + "-title";
  return (
    <section id={id} className={s.section} data-wide={wide || undefined} data-split={artwork ? true : undefined} aria-labelledby={heading}>
      <div className={s.content}>
        <h2 id={heading}>{title}</h2>
        {children}
      </div>
      {artwork && <div className={s.art} data-reveal="sketch">{artwork}</div>}
    </section>
  );
}
