import type { ThemeImage } from "../../lib/content/types";
import { resolveMediaPath } from "../../lib/media/paths";
import { SectionFrame } from "../layout/SectionFrame";
import { Sketch } from "../shared/Sketch";
import s from "./Portfolio.module.css";

interface AboutSectionProps {
  readonly title: string;
  readonly biography?: string;
  readonly interests: readonly string[];
  readonly desk?: ThemeImage;
  readonly cv?: string;
  readonly cvLabel: string;
}

export function AboutSection({ title, biography, interests, desk, cv, cvLabel }: AboutSectionProps) {
  return (
    <SectionFrame id="about" title={title} artwork={<Sketch kind="desk" asset={desk} />}>
      {biography && <p>{biography}</p>}
      {interests.length > 0 && <em>{interests.join("   /   ")}</em>}
      {cv && <div className={s.actions}>
        <a href={resolveMediaPath(cv, process.env.NEXT_PUBLIC_BASE_PATH, "pdf")}>{cvLabel} ↗</a>
      </div>}
    </SectionFrame>
  );
}
