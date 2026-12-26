import type { Metadata } from "next";
import { Fragment } from "react";
import { StudioRail } from "../components/layout/StudioRail";
import { resolvePage } from "../components/sections/SectionRenderer";
import { portfolio } from "../lib/content/load";
import { homepageMetadata, personData, serializeJsonLd } from "../lib/seo/metadata";
import { siteConfig } from "../lib/seo/urls";

const site = siteConfig(process.env);
export const metadata: Metadata = homepageMetadata(portfolio, site);
const person = personData(portfolio, site);

if (typeof metadata.description === "string" && metadata.description.length > 200) {
  console.warn("Review the long homepage description. Consider a shorter seo.description for previews.");
}

export default function Page() {
  const { sections, items } = resolvePage(portfolio);

  return (
    <>
      {person && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(person) }} />
      )}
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
    </>
  );
}
