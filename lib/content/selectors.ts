import type {
  Certification, ContentItem, JourneyEntry, JourneyType, PortfolioContent,
  Project, SectionConfig, SectionId, SkillGroup, SocialLink,
} from "./types";

// Callers supply validated v1 data. Selected records may share references with it.
type Content = Readonly<PortfolioContent>;

function isVisible(item: ContentItem): boolean {
  return item.visible;
}

function filterVisible<T extends ContentItem>(items: readonly T[]): readonly T[] {
  return items.filter(isVisible);
}

/** Configuration lookup includes disabled sections. */
export function getSectionById(content: Content, id: SectionId): SectionConfig | undefined {
  return content.sections.find(section => section.id === id);
}

/** Check item availability independently of the section's own settings. */
export function hasSectionContent(content: Content, id: SectionId): boolean {
  switch (id) {
    case "home":
      // Validation guarantees a name, initials and two non-blank headline parts.
      return true;
    case "work":
      return content.projects.some(isVisible);
    case "about":
      return content.about !== undefined || content.interests.length > 0;
    case "skills":
      return content.skills.some(group => group.visible && group.skills.some(isVisible));
    case "journey":
      return content.journey.some(isVisible);
    case "certifications":
      return content.certifications.some(isVisible);
    case "contact":
      return hasEmail(content) || hasSocialLinks(content);
  }
}

function canDisplay(content: Content, section: SectionConfig | undefined): boolean {
  return section?.visible === true && hasSectionContent(content, section.id);
}

export function isSectionVisible(content: Content, id: SectionId): boolean {
  return canDisplay(content, getSectionById(content, id));
}

export function getVisibleSections(content: Content): readonly SectionConfig[] {
  return content.sections.filter(section => canDisplay(content, section));
}

export function getNavigationItems(content: Content): readonly SectionConfig[] {
  return getVisibleSections(content).filter(section => section.showInNavigation);
}

// A matching item itself proves availability. Check the parent switch first
// so collection selectors do not need a separate existence scan.
function isEnabled(content: Content, id: SectionId): boolean {
  return getSectionById(content, id)?.visible === true;
}

export function getVisibleSkillGroups(content: Content): readonly SkillGroup[] {
  if (!isEnabled(content, "skills")) return [];
  return content.skills.flatMap(group => {
    if (!group.visible) return [];
    const skills = filterVisible(group.skills);
    if (!skills.length) return [];
    return skills.length === group.skills.length ? [group] : [{ ...group, skills }];
  });
}

export function hasSkills(content: Content): boolean {
  return isSectionVisible(content, "skills");
}

export function getVisibleProjects(content: Content): readonly Project[] {
  return isEnabled(content, "work") ? filterVisible(content.projects) : [];
}

export function getFeaturedProjects(content: Content): readonly Project[] {
  if (!isEnabled(content, "work")) return [];
  return content.projects.filter(project => project.visible && project.featured);
}

/** Match the stored public slug exactly, without trimming or rewriting it. */
export function getProjectBySlug(content: Content, slug: string): Project | undefined {
  if (!slug || !isEnabled(content, "work")) return undefined;
  return content.projects.find(project => project.visible && project.slug === slug);
}

export function hasProjects(content: Content): boolean {
  return isSectionVisible(content, "work");
}

function journeyEntries(content: Content, type?: JourneyType): readonly JourneyEntry[] {
  if (!isEnabled(content, "journey")) return [];
  return content.journey.filter(entry => entry.visible && (type === undefined || entry.type === type));
}

export function getVisibleJourneyEntries(content: Content): readonly JourneyEntry[] {
  return journeyEntries(content);
}

export function getEducationEntries(content: Content): readonly JourneyEntry[] {
  return journeyEntries(content, "education");
}

export function getExperienceEntries(content: Content): readonly JourneyEntry[] {
  return journeyEntries(content, "experience");
}

export function getVisibleCertifications(content: Content): readonly Certification[] {
  return isEnabled(content, "certifications") ? filterVisible(content.certifications) : [];
}

export function hasCertifications(content: Content): boolean {
  return isSectionVisible(content, "certifications");
}

/** Links can appear outside Contact. The placement controls its own visibility. */
export function getVisibleSocialLinks(content: Content): readonly SocialLink[] {
  return filterVisible(content.socialLinks);
}

export function hasSocialLinks(content: Content): boolean {
  return content.socialLinks.some(isVisible);
}

export function hasEmail(content: Content): boolean {
  return content.email !== undefined;
}

export function hasCV(content: Content): boolean {
  return content.cv !== undefined;
}

export function hasPortrait(content: Content): boolean {
  return content.portrait !== undefined;
}
