import { HomeName } from "../shared/HomeName";
import s from "../sections/Portfolio.module.css";
import { Fragment } from "react";
import { StudioRail } from "../layout/StudioRail";
import { resolvePage } from "../sections/SectionRenderer";
import type { PortfolioContent } from "../../lib/content/types";

export function PortfolioPage({ portfolio }: { portfolio: PortfolioContent }) {
  const { sections, items } = resolvePage(portfolio);

  const { footer, name, labels } = portfolio;
  const first = sections[0];
  return (
    <>
      <StudioRail
        items={items}
        sectionIds={sections.map(section => section.id)}
        themeLabel={portfolio.labels.theme}
      />
      <main>
        {sections.map(section => (
          <Fragment key={section.id}>{section.render(section, sections)}</Fragment>
        ))}
      </main>
      {footer.visible && (footer.showName || (first && footer.showBackToTop)) && (
        <footer className={s.footer}>
          {footer.showName && <HomeName name={name} />}
          {first && footer.showBackToTop && <a href={"#" + first.id}>{labels.backToTop} ↑</a>}
        </footer>
      )}
    </>
  );
}
