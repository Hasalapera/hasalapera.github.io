import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as select from "../lib/content/selectors.ts";
import type {
  ContentItem, JourneyEntry, PortfolioContent, Project, SectionConfig, SectionId, SkillGroup,
} from "../lib/content/types.ts";
import { validatePortfolioContent } from "../lib/content/validate.ts";

function validated(input: unknown): PortfolioContent {
  const result = validatePortfolioContent(input);
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  return result.data;
}

function section(id: SectionId, visible = true, showInNavigation = true): SectionConfig {
  return { id, visible, showInNavigation, title: "Title " + id, navigationLabel: "Menu " + id };
}

function project(id: string, visible = true, featured = false): Project {
  return {
    id, slug: "test-" + id, title: "Title " + id, visible, featured, summary: "Summary",
    description: "Description", role: "Role", problem: "Problem", solution: "Solution",
    technologies: ["A", "B"], gallery: [], seo: { title: "SEO " + id },
  };
}

const image = { src: "test.webp", width: 20, height: 30, alt: "Test image" };

function group(id: string, visible: boolean, ...flags: boolean[]): SkillGroup {
  return {
    id, title: "Group " + id, visible, illustration: { light: { ...image, alt: "" } },
    skills: flags.map((flag, i) => ({
      id: "skill-" + i, visible: flag, name: "Skill " + i, example: "Example " + i,
    })),
  };
}

const education: JourneyEntry = {
  id: "edu", type: "education", title: "Study", place: "School",
  visible: true, current: true, startDate: "2025",
};
const experience: JourneyEntry = {
  id: "exp", type: "experience", title: "Role", place: "Company",
  visible: true, current: false, startDate: "2022-04", endDate: "2024-01-31",
};
const link = { id: "link", platform: "Test", label: "Profile", url: "https://example.org/", visible: true };
const certificate = { id: "cert", issuer: "Issuer", title: "Test", visible: true };

// Synthetic v1 content, independent of the owner's portfolio and migration defaults.
function fixture(overrides: Partial<PortfolioContent> = {}): PortfolioContent {
  const colors = {
    background: "#FFFFFF", text: "#111111", accent: "#222222",
    border: "#767676", mutedText: "#505050", surface: "#F5F5F5",
  };
  return validated({
    schemaVersion: 1, name: "Test", initials: "T", headline: ["One", "Two"],
    roles: [], interests: [], projects: [], skills: [], journey: [], certifications: [], socialLinks: [],
    sections: [
      section("work"), section("contact"), section("home"), section("journey"),
      section("skills"), section("about"), section("certifications"),
    ],
    labels: {
      work: "Work", cv: "CV", theme: "Theme", slider: "Slider", hint: "Hint",
      skillExample: "Example", allProjects: "All", projectOverview: "Overview", role: "Role",
      technologies: "Tools", problem: "Problem", solution: "Solution", sketch: "Sketch",
      final: "Final", projectSlider: "Compare", repository: "Repo", liveDemo: "Demo",
      previous: "Previous", next: "Next", all: "All", education: "Education",
      experience: "Experience", present: "Present", viewCertificate: "View", verifyCertificate: "Verify",
      email: "Email", copyEmail: "Copy", copied: "Copied", copyFailed: "Failed", backToTop: "Top",
    },
    animations: { enabled: false, durationMs: 0, hoverEffects: false, scrollReveal: false, heroTransition: false },
    theme: { defaultMode: "system", light: { ...colors }, dark: { ...colors } },
    illustrations: {}, seo: {}, footer: { visible: false, showName: false, showBackToTop: false },
    ...overrides,
  } satisfies PortfolioContent);
}

function ids(items: readonly ContentItem[]) {
  return items.map(item => item.id);
}

test("configuration lookup and item availability are independent of visibility and navigation", () => {
  for (const visible of [false, true]) {
    for (const populated of [false, true]) {
      for (const menu of [false, true]) {
        const work = section("work", visible, menu);
        const data = fixture({ sections: [work], projects: [project("one", populated)] });
        assert.equal(select.getSectionById(data, "work"), work);
        assert.equal(select.hasSectionContent(data, "work"), populated);
        assert.equal(select.isSectionVisible(data, "work"), visible && populated);
        assert.deepEqual(select.getVisibleSections(data), visible && populated ? [work] : []);
        assert.deepEqual(select.getNavigationItems(data), visible && populated && menu ? [work] : []);
      }
    }
  }
  const missing = fixture({ sections: [], projects: [project("one")] });
  assert.equal(select.getSectionById(missing, "work"), undefined);
  assert.equal(select.hasSectionContent(missing, "work"), true);
  assert.equal(select.isSectionVisible(missing, "work"), false);
  assert.deepEqual(select.getNavigationItems(missing), []);
});

test("a minimal validated profile supports Home alone, even with decorative illustrations", () => {
  const data = fixture({ illustrations: { desk: { light: image }, envelope: { light: image } } });
  assert.deepEqual(ids(select.getVisibleSections(data)), ["home"]);
  assert.deepEqual(ids(select.getNavigationItems(data)), ["home"]);
  assert.deepEqual(select.getVisibleProjects(data), []);
  assert.deepEqual(select.getFeaturedProjects(data), []);
  assert.equal(select.getProjectBySlug(data, "example"), undefined);
  assert.equal(select.hasProjects(data), false);
  assert.deepEqual(select.getVisibleSkillGroups(data), []);
  assert.equal(select.hasSkills(data), false);
  assert.deepEqual(select.getVisibleCertifications(data), []);
  assert.equal(select.hasCertifications(data), false);
  assert.deepEqual(select.getVisibleSocialLinks(data), []);
  assert.equal(select.hasSocialLinks(data), false);
  assert.equal(select.hasEmail(data), false);
  assert.equal(select.hasCV(data), false);
  assert.equal(select.hasPortrait(data), false);
  assert.ok(select.isSectionVisible(fixture({ interests: ["Interest"] }), "about"));
  assert.ok(select.isSectionVisible(fixture({ about: "Biography" }), "about"));
});

test("navigation respects custom order and labels, including a populated section outside the menu", () => {
  const data = fixture({
    sections: [section("journey"), section("work", true, false), section("skills"),
      section("about", false), section("home"), section("contact")],
    journey: [education], projects: [project("a")], about: "Text", email: "test@example.org",
  });
  const shown = select.getVisibleSections(data);
  const menu = select.getNavigationItems(data);
  assert.deepEqual(ids(shown), ["journey", "work", "home", "contact"]);
  assert.deepEqual(menu.map(s => s.navigationLabel), ["Menu journey", "Menu home", "Menu contact"]);
  assert.ok(menu.every(item => shown.includes(item)));
  assert.ok(select.hasProjects(data));
  assert.deepEqual(ids(select.getVisibleProjects(data)), ["a"]);
});

test("skills keep group metadata, stable order and only visible children of visible groups", () => {
  const mixed = group("z", true, true, false, true);
  const whole = group("a", true, true);
  const data = fixture({ skills: [
    mixed, group("hidden", false, true), group("empty", true), group("none", true, false), whole,
  ] });
  const groups = select.getVisibleSkillGroups(data);
  assert.ok(select.hasSkills(data));
  assert.deepEqual(ids(groups), ["z", "a"]);
  assert.deepEqual(ids(groups[0].skills), ["skill-0", "skill-2"]);
  assert.deepEqual(groups[0].illustration, mixed.illustration);
  assert.equal(groups[0].title, mixed.title);
  assert.notEqual(groups[0], mixed);
  assert.equal(groups[1], whole);
  assert.deepEqual(ids(mixed.skills), ["skill-0", "skill-1", "skill-2"]);
  const empty = fixture({ skills: [group("a", true, false), group("b", false, true), group("c", true)] });
  assert.equal(select.hasSectionContent(empty, "skills"), false);
  assert.deepEqual(select.getVisibleSkillGroups(empty), []);
  assert.deepEqual(ids(select.getNavigationItems(empty)), ["home"]);
});

test("project lists, featuring and exact slug lookup agree on public eligibility", () => {
  const projects = [project("z"), project("b", true, true), project("x", false, true), project("a", true, true)];
  const data = fixture({ projects });
  const shown = select.getVisibleProjects(data);
  const featured = select.getFeaturedProjects(data);
  assert.deepEqual(ids(shown), ["z", "b", "a"]);
  assert.deepEqual(ids(featured), ["b", "a"]);
  assert.ok(featured.every(item => shown.includes(item)));
  assert.equal(select.getProjectBySlug(data, "test-b"), projects[1]);
  for (const slug of ["test-x", "unknown", "", "TEST-B", " test-b", "test-b/"]) {
    assert.equal(select.getProjectBySlug(data, slug), undefined);
  }
  assert.deepEqual(select.getFeaturedProjects(fixture({ projects: [project("a")] })), []);
  assert.equal(select.hasProjects(fixture({ projects: [project("a", false)] })), false);
});

test("journey filters keep dates, ongoing status and owner order, even with just one category", () => {
  const mixed = fixture({ journey: [
    education, { ...experience, id: "hidden-exp", visible: false }, experience,
    { ...education, id: "hidden-edu", visible: false }, { ...education, id: "old", startDate: "2020" },
  ] });
  assert.deepEqual(ids(select.getVisibleJourneyEntries(mixed)), ["edu", "exp", "old"]);
  assert.deepEqual(ids(select.getEducationEntries(mixed)), ["edu", "old"]);
  assert.deepEqual(select.getExperienceEntries(mixed), [experience]);
  assert.deepEqual(select.getEducationEntries(mixed)[0], education);
  for (const entry of [education, experience]) {
    const data = fixture({ journey: [entry] });
    assert.ok(select.isSectionVisible(data, "journey"));
    assert.deepEqual(select.getEducationEntries(data), entry === education ? [entry] : []);
    assert.deepEqual(select.getExperienceEntries(data), entry === experience ? [entry] : []);
  }
  const hidden = fixture({ status: "Open to internships", journey: [{ ...education, visible: false }] });
  assert.equal(select.hasSectionContent(hidden, "journey"), false);
  assert.deepEqual(select.getVisibleJourneyEntries(hidden), []);
  assert.deepEqual(select.getExperienceEntries(hidden), []);
});

test("certificates need no verification link and retain optional preview and URL", () => {
  const verified = { ...certificate, id: "a", preview: image, verificationUrl: "https://example.org/verify" };
  const hidden = { ...certificate, id: "hidden", visible: false };
  const data = fixture({ certifications: [certificate, hidden, verified] });
  assert.ok(select.hasCertifications(data));
  assert.deepEqual(select.getVisibleCertifications(data), [certificate, verified]);
  assert.equal(select.hasCertifications(fixture({ certifications: [hidden] })), false);
});

test("hidden or missing parent sections block all public collection and project lookups", () => {
  for (const sections of [[], fixture().sections.map(item => ({ ...item, visible: false }))]) {
    const data = fixture({ sections, skills: [group("one", true, true)], projects: [project("a", true, true)],
      journey: [education, experience], certifications: [certificate] });
    for (const id of ["work", "skills", "journey", "certifications"] as const) {
      assert.equal(select.hasSectionContent(data, id), true);
      assert.equal(select.isSectionVisible(data, id), false);
    }
    assert.deepEqual(select.getVisibleSections(data), []);
    assert.deepEqual(select.getNavigationItems(data), []);
    assert.equal(select.hasSkills(data), false);
    assert.equal(select.hasProjects(data), false);
    assert.equal(select.hasCertifications(data), false);
    assert.equal(select.getProjectBySlug(data, "test-a"), undefined);
    assert.deepEqual(select.getVisibleProjects(data), []);
    assert.deepEqual(select.getFeaturedProjects(data), []);
    assert.deepEqual(select.getVisibleSkillGroups(data), []);
    assert.deepEqual(select.getVisibleJourneyEntries(data), []);
    assert.deepEqual(select.getEducationEntries(data), []);
    assert.deepEqual(select.getExperienceEntries(data), []);
    assert.deepEqual(select.getVisibleCertifications(data), []);
  }
});

test("Contact needs email or a visible link, while link reuse is independent of Contact", () => {
  const other = { ...link, id: "a", label: "Other", url: "https://example.org/a" };
  const hidden = { ...link, id: "hidden", visible: false };
  const socialLinks = [link, hidden, other];
  const emailOnly = fixture({ email: "test@example.org" });
  assert.ok(select.hasEmail(emailOnly));
  assert.ok(select.isSectionVisible(emailOnly, "contact"));
  assert.ok(select.isSectionVisible(fixture({ socialLinks }), "contact"));
  const hiddenOnly = fixture({ socialLinks: [hidden] });
  assert.equal(select.hasSocialLinks(hiddenOnly), false);
  assert.equal(select.isSectionVisible(hiddenOnly, "contact"), false);
  const data = fixture({ sections: [section("contact", false)], socialLinks });
  assert.equal(select.isSectionVisible(data, "contact"), false);
  assert.ok(select.hasSocialLinks(data));
  assert.deepEqual(select.getVisibleSocialLinks(data), [link, other]);
});

test("portrait without a dark variant and CV are available independently of contact methods", () => {
  const data = fixture({ cv: "files/test.pdf", portrait: { photo: image, sketch: { light: image } } });
  assert.ok(select.hasCV(data));
  assert.ok(select.hasPortrait(data));
  assert.equal(select.hasSectionContent(data, "contact"), false);
  assert.ok(select.hasEmail(fixture({ sections: [], email: "draft@example.org" })));
});

function freezeDeep(value: unknown): void {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const child of Object.values(value)) freezeDeep(child);
}

function selection(data: PortfolioContent) {
  return {
    sections: select.getVisibleSections(data), menu: select.getNavigationItems(data),
    projects: select.getVisibleProjects(data), featured: select.getFeaturedProjects(data),
    lookup: select.getProjectBySlug(data, "test-a"), skills: select.getVisibleSkillGroups(data),
    journey: select.getVisibleJourneyEntries(data), education: select.getEducationEntries(data),
    experience: select.getExperienceEntries(data), certificates: select.getVisibleCertifications(data),
    links: select.getVisibleSocialLinks(data), email: select.hasEmail(data),
    cv: select.hasCV(data), portrait: select.hasPortrait(data),
  };
}

test("deeply frozen inputs, interleaved draft previews and repeated calls preserve original data", () => {
  const published = fixture({ projects: [project("a", true, true)], journey: [education, experience],
    skills: [group("z", true, true, false)], socialLinks: [link], certifications: [certificate] });
  const before = structuredClone(published);
  freezeDeep(published);
  const preview = validated(structuredClone(published));
  const expected = selection(published);
  assert.deepEqual(selection(preview), expected);
  const changedDraft = fixture({ ...preview, projects: [], skills: [] });
  assert.deepEqual(selection(changedDraft).projects, []);
  assert.deepEqual(selection(changedDraft).skills, []);
  assert.deepEqual(selection(published), expected);
  assert.deepEqual(published, before);
});

test("real validated JSON follows the same public selection rules", t => {
  const raw: unknown = JSON.parse(readFileSync(new URL("../content/portfolio.json", import.meta.url), "utf8"));
  const data = validated(raw);
  const before = structuredClone(data);
  const view = selection(data);
  // Check invariants so edits to actual owner content do not require test fixture edits.
  assert.deepEqual(view.sections, data.sections.filter(s => select.isSectionVisible(data, s.id)));
  assert.deepEqual(view.menu, view.sections.filter(s => s.showInNavigation));
  assert.equal(select.hasProjects(data), view.projects.length > 0);
  assert.equal(select.hasSkills(data), view.skills.length > 0);
  assert.equal(select.hasCertifications(data), view.certificates.length > 0);
  assert.equal(select.hasSocialLinks(data), view.links.length > 0);
  assert.equal(view.journey.length, view.education.length + view.experience.length);
  assert.deepEqual(data, before);
  t.diagnostic(JSON.stringify({
    sections: ids(view.sections), navigation: ids(view.menu), projects: view.projects.length,
    featured: view.featured.length, skillGroups: view.skills.length, education: view.education.length,
    experience: view.experience.length, certifications: view.certificates.length, links: view.links.length,
    email: view.email, cv: view.cv, portrait: view.portrait,
  }));
});
