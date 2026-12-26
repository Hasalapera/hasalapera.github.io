import type { ReactElement } from "react";
import type { PortfolioContent, SectionConfig, SectionId } from "../../lib/content/types";
import { resolveNavigation } from "../../lib/content/navigation";
import {
  getNavigationItems, getVisibleJourneyEntries, getVisibleSections, hasEmail,
} from "../../lib/content/selectors";
import { AboutSection } from "./AboutSection";
import { ContactSection } from "./ContactSection";
import { HeroSection } from "./HeroSection";
import { JourneySection } from "./JourneySection";

type SectionRenderer = (
  section: SectionConfig,
  destinations: readonly SectionConfig[],
) => ReactElement;

function createRenderers(data: Readonly<PortfolioContent>) {
  const { labels } = data;
  const email = hasEmail(data) ? data.email : undefined;

  return {
    home: (_, destinations) => (
      <HeroSection
        name={data.name}
        initials={data.initials}
        headline={data.headline}
        roles={data.roles}
        status={data.status}
        portrait={data.portrait}
        cv={data.cv}
        labels={labels}
        aboutLabel={destinations.find(section => section.id === "about")?.navigationLabel}
      />
    ),
    about: section => (
      <AboutSection title={section.title} biography={data.about} interests={data.interests} />
    ),
    journey: section => (
      <JourneySection title={section.title} entries={getVisibleJourneyEntries(data)} labels={labels} />
    ),
    // The current Contact UI cannot present a social-only profile.
    contact: email ? section => <ContactSection title={section.title} email={email} /> : undefined,
  } satisfies Partial<Record<SectionId, SectionRenderer>>;
}

export type RenderedSectionId = keyof ReturnType<typeof createRenderers>;

export function resolvePage(data: Readonly<PortfolioContent>) {
  return resolveNavigation<RenderedSectionId, SectionRenderer>(
    getVisibleSections(data),
    getNavigationItems(data),
    createRenderers(data),
  );
}
