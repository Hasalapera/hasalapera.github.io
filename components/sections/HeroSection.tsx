import { resolveMediaPath } from "../../lib/media/paths";
import { MediaImage, ThemeMediaImage } from "../shared/MediaImage";
import type { PortfolioContent, PortfolioLabels } from "../../lib/content/types";
import { ComparisonSlider } from "../interactive/ComparisonSlider";
import { HeroStage } from "../interactive/HeroStage";
import s from "../../app/page.module.css";

interface HeroSectionProps extends Readonly<Pick<PortfolioContent,
  "name" | "initials" | "headline" | "roles" | "status" | "portrait" | "cv"
>> {
  readonly labels: Readonly<Pick<PortfolioLabels, "slider" | "hint" | "cv">>;
  readonly aboutLabel?: string;
}

export function HeroSection({
  name, initials, headline, roles, status, portrait, cv, labels, aboutLabel,
}: HeroSectionProps) {
  return (
    <section id="home" className={s.hero}>
      <header>
        <strong>{name}</strong>
        {status && <span>{status}</span>}
      </header>
      <HeroStage>
        <h1>
          {headline[0]} <b>×</b> <i>{headline[1]}</i>
        </h1>
        <ComparisonSlider
          label={labels.slider}
          hint={labels.hint}
          photo={portrait ? <MediaImage asset={portrait.photo} eager fallback={initials} /> : initials}
          sketch={portrait ? (
            <ThemeMediaImage asset={portrait.sketch} eager fallback={initials} />
          ) : initials}
        />
        <div className={s.roles}>
          {roles.join("  ·  ")}
          {cv && <a href={resolveMediaPath(cv, process.env.NEXT_PUBLIC_BASE_PATH, "pdf")}>{labels.cv} ↓</a>}
        </div>
      </HeroStage>
      {aboutLabel && (
        <a className={s.down} href="#about">
          {aboutLabel}　↓
        </a>
      )}
    </section>
  );
}
