import type { ReactElement } from "react";
import type { PortfolioContent, SectionConfig, SectionId } from "../../lib/content/types";
import { resolveNavigation } from "../../lib/content/navigation";
import {
  getNavigationItems, getVisibleJourneyEntries, getVisibleSections,
  getVisibleProjects, getVisibleSkillGroups, getVisibleCertifications, getVisibleSocialLinks,
} from "../../lib/content/selectors";
import { CertificationsSection } from "./CertificationsSection";
import { AboutSection } from "./AboutSection";
import { ContactSection } from "./ContactSection";
import { HeroSection } from "./HeroSection";
import { JourneySection } from "./JourneySection";
import { SkillsSection } from "./SkillsSection";
import { WorkSection } from "./WorkSection";

type SectionRenderer = (
  section: SectionConfig,
  destinations: readonly SectionConfig[],
) => ReactElement;

function createRenderers(data: Readonly<PortfolioContent>) {
  const { labels, illustrations, cv } = data;
  return {
    home: (_, destinations) => (
      <HeroSection
        name={data.name} initials={data.initials} headline={data.headline}
        roles={data.roles} status={data.status} portrait={data.portrait} cv={cv} labels={labels}
        work={destinations.some(section => section.id === "work")}
        aboutLabel={destinations.find(section => section.id === "about")?.navigationLabel}
      />
    ),
    about: ({ title }) => <AboutSection title={title} biography={data.about} interests={data.interests}
      desk={illustrations.desk} cv={cv} cvLabel={labels.cv} />,
    work: ({ title }) => <WorkSection title={title} projects={getVisibleProjects(data)} />,
    skills: ({ title }) => <SkillsSection title={title} label={labels.skillExample} groups={getVisibleSkillGroups(data)} />,
    journey: ({ title }) => <JourneySection title={title} entries={getVisibleJourneyEntries(data)}
      labels={labels} bridge={illustrations.bridge} />,
    certifications: ({ title }) => <CertificationsSection title={title} items={getVisibleCertifications(data)} labels={labels} />,
    contact: ({ title }) => <ContactSection title={title} email={data.email} links={getVisibleSocialLinks(data)}
      labels={labels} envelope={illustrations.envelope} />,
  } satisfies Record<SectionId, SectionRenderer>;
}

export type RenderedSectionId = keyof ReturnType<typeof createRenderers>;

export function resolvePage(data: Readonly<PortfolioContent>) {
  return resolveNavigation<RenderedSectionId, SectionRenderer>(
    getVisibleSections(data), getNavigationItems(data), createRenderers(data),
  );
}
