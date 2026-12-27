import { HomeName } from "../shared/HomeName";
import { resolveMediaPath } from "../../lib/media/paths";
import { MediaImage, ThemeMediaImage } from "../shared/MediaImage";
import type { PortfolioContent, PortfolioLabels } from "../../lib/content/types";
import { PortraitReveal } from "../interactive/PortraitReveal";
import s from "../../app/page.module.css";

interface HeroSectionProps extends Readonly<Pick<PortfolioContent,
  "name" | "initials" | "headline" | "roles" | "status" | "portrait" | "cv"
>> {
  readonly labels: Readonly<Pick<PortfolioLabels, "cv" | "work">>;
  readonly work: boolean;
  readonly aboutLabel?: string;
}

export function HeroSection({
  name, initials, headline, roles, status, portrait, cv, labels, aboutLabel, work,
}: HeroSectionProps) {
  return (
    <section id="home" className={s.hero}
      data-monochrome={portrait && portrait.photo.src === portrait.sketch.light.src && !portrait.sketch.dark || undefined}>
      <header>
        <HomeName name={name} />
        {status && <span>{status}</span>}
      </header>
      <div className={s.stage}>
        <svg className={s.geometry} viewBox="0 0 400 400" aria-hidden="true" fill="none" stroke="currentColor">
          <circle cx="198" cy="194" r="156" strokeDasharray="4 4"/>
          <path d="M4 133H394M7 258H376M81 19V389M291 10V375M46 347 363 30M195 8V390M20 194H390"/>
          <path d="M80 73H314V304H80Z" strokeDasharray="2 5"/>
        </svg>
        <h1 data-hero-title="">
          {headline[0]} <b>×</b> <i>{headline[1]}</i>
        </h1>
        <PortraitReveal
          photo={portrait ? <MediaImage asset={portrait.photo} eager fallback={initials} /> : initials}
          sketch={portrait ? (
            <ThemeMediaImage asset={portrait.sketch} eager fallback={initials} />
          ) : initials}
        />
        <div className={s.roles}>
          <div>{roles.join("  ·  ") || null}</div>
          {work && <a href="#work">{labels.work} ↗</a>}
          {cv && <a href={resolveMediaPath(cv, process.env.NEXT_PUBLIC_BASE_PATH, "pdf")}>{labels.cv} ↓</a>}
        </div>
      </div>
      {aboutLabel && (
        <a className={s.down} href="#about">
          {aboutLabel}　↓
        </a>
      )}
    </section>
  );
}
