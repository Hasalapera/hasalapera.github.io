import type { PortfolioLabels, SocialLink, ThemeImage } from "../../lib/content/types";
import { SectionFrame } from "../layout/SectionFrame";
import { Sketch } from "../shared/Sketch";
import { CopyEmail } from "../interactive/PortfolioControls";
import s from "./Portfolio.module.css";

interface ContactSectionProps {
  readonly title: string;
  readonly email?: string;
  readonly links: readonly SocialLink[];
  readonly labels: PortfolioLabels;
  readonly envelope?: ThemeImage;
}

export function ContactSection({ title, email, links, labels, envelope }: ContactSectionProps) {
  const { copyEmail, copied, copyFailed } = labels;
  return (
    <SectionFrame id="contact" title={title} artwork={<Sketch kind="envelope" asset={envelope} />}>
      {email && <>
        <CopyEmail email={email} labels={{ copyEmail, copied, copyFailed }} />
        <div className={s.actions}><a href={"mailto:" + email}>{labels.email} ↗</a></div>
      </>}
      {links.length > 0 && <div className={s.social}>
        {links.map(link => <a key={link.id} href={link.url}>{link.label} ↗</a>)}
      </div>}
    </SectionFrame>
  );
}
