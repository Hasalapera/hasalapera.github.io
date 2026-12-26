import type { ReactElement } from "react";
import type { PortfolioContent, SectionConfig, SectionId } from "../../lib/content/types";
import { resolveNavigation } from "../../lib/content/navigation";
import {
  getNavigationItems, getVisibleJourneyEntries, getVisibleSections,
  getVisibleProjects, getVisibleSkillGroups, getVisibleCertifications, getVisibleSocialLinks,
} from "../../lib/content/selectors";
import { resolveMediaPath } from "../../lib/media/paths";
import { Certificates, Skills } from "../interactive/PortfolioControls";
import { SectionFrame } from "../layout/SectionFrame";
import { MediaImage, ThemeMediaImage } from "../shared/MediaImage";
import { AboutSection } from "./AboutSection";
import { ContactSection } from "./ContactSection";
import { HeroSection } from "./HeroSection";
import { JourneySection } from "./JourneySection";
import { WorkSection } from "./WorkSection";
import s from "./Portfolio.module.css";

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
    skills: ({ title }) => (
      <SectionFrame id="skills" title={title} wide>
        <Skills example={labels.skillExample} groups={getVisibleSkillGroups(data).map(({ id, title, skills, illustration }) => ({
          id, title, skills, artwork: illustration && <ThemeMediaImage asset={illustration} />,
        }))} />
      </SectionFrame>
    ),
    journey: ({ title }) => <JourneySection title={title} entries={getVisibleJourneyEntries(data)}
      labels={labels} bridge={illustrations.bridge} />,
    certifications: ({ title }) => (
      <SectionFrame id="certifications" title={title} wide>
        <Certificates items={getVisibleCertifications(data).map(item => ({
          id: item.id, title: item.title, detail: [item.issuer, item.issueDate].filter(Boolean).join(" · "),
          preview: (item.preview || item.verificationUrl) && <>
            {item.preview && <MediaImage asset={item.preview} />}
            <div className={s.actions}>
              {item.preview && <a href={resolveMediaPath(item.preview.src, process.env.NEXT_PUBLIC_BASE_PATH, "image")}>{labels.viewCertificate}</a>}
              {item.verificationUrl && <a href={item.verificationUrl}>{labels.verifyCertificate} ↗</a>}
            </div>
          </>,
        }))} />
      </SectionFrame>
    ),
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
