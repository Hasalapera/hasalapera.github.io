import { PortfolioPage } from "../components/layout/PortfolioPage";
import type { Metadata } from "next";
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
  return (
    <>
      {person && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(person) }} />
      )}
      <PortfolioPage portfolio={portfolio} />
    </>
  );
}
