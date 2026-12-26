import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { activeSectionAt } from "../hooks/activeSection.ts";
import { resolveNavigation, sectionHref } from "../lib/content/navigation.ts";
import {
  getNavigationItems, getSectionById, getVisibleSections, getVisibleSocialLinks,
  hasEmail, hasSectionContent, isSectionVisible,
} from "../lib/content/selectors.ts";
import type { PortfolioContent, SectionConfig, SectionId } from "../lib/content/types.ts";
import { validatePortfolioContent } from "../lib/content/validate.ts";

function validated(input: unknown): PortfolioContent {
  const result = validatePortfolioContent(input);
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  return result.data;
}

const profile = validated(JSON.parse(readFileSync(
  new URL("../content/portfolio.json", import.meta.url), "utf8",
)));

function section(id: SectionId, visible = true, showInNavigation = true): SectionConfig {
  return { id, title: "Title " + id, navigationLabel: "Menu " + id, visible, showInNavigation };
}

function draft(sections: readonly SectionConfig[], changes: Partial<PortfolioContent> = {}) {
  return validated({
    ...profile, sections, about: "Biography", interests: [], email: "test@example.org",
    journey: [{ id: "item", type: "education", title: "Item", place: "Test", current: true, visible: true }],
    projects: [], skills: [], certifications: [], socialLinks: [], ...changes,
  });
}

// Tokens stand in for renderer values. The React suite exercises the actual registry.
function resolve(data: PortfolioContent) {
  const registry = {
    home: "hero", about: "story", journey: "timeline",
    contact: hasEmail(data) ? "email" : undefined,
  };
  return resolveNavigation(getVisibleSections(data), getNavigationItems(data), registry);
}

function expectOrder(data: PortfolioContent, order: SectionId[], menu = order) {
  const { sections, items } = resolve(data);
  const ids = sections.map(s => s.id);
  const links = items.map(item => item.id);
  assert.deepEqual(ids, order);
  assert.deepEqual(links, menu);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(links).size, links.length);
  assert.deepEqual(links, ids.filter(id => getSectionById(data, id)?.showInNavigation));
  for (const item of items) {
    assert.equal(item.navigationLabel, getSectionById(data, item.id)?.navigationLabel);
    assert.equal(sectionHref(item.id), "#" + item.id);
    assert.equal(ids.filter(id => id === item.id).length, 1);
  }
}

test("Home is promoted without sorting the other configured destinations", () => {
  for (const index of [0, 1, 3]) {
    const sections = [section("journey"), section("contact"), section("about")];
    sections.splice(index, 0, section("home"));
    const data = draft(sections);
    const original = structuredClone(data);
    expectOrder(data, ["home", "journey", "contact", "about"]);
    assert.deepEqual(data, original);
  }
});

test("hidden and missing Home stay absent, including single and empty pages", () => {
  expectOrder(draft([section("home", false), section("journey"), section("about")]), ["journey", "about"]);
  expectOrder(draft([section("about"), section("journey")]), ["about", "journey"]);
  expectOrder(draft([section("home")]), ["home"]);
  expectOrder(draft([section("journey")]), ["journey"]);
  expectOrder(draft([section("about", false), section("home", false)]), []);
  expectOrder(draft([]), []);
});

test("content, visibility and menu switches are independent", () => {
  for (const visible of [false, true]) {
    for (const enabled of [false, true]) {
      for (const populated of [false, true]) {
        const data = draft([section("contact", visible, enabled)]);
        if (!populated) delete data.email;
        const checked = validated(data);
        const destinations: SectionId[] = visible && populated ? ["contact"] : [];
        expectOrder(checked, destinations, enabled ? destinations : []);
      }
    }
  }
  expectOrder(draft([section("home", true, false), section("about", true, false)]), ["home", "about"], []);
});

test("navigation is an ordered subset after filtering, including a single link", () => {
  const data = draft([
    section("journey"), section("contact", false), section("home", true, false),
    section("about", true, false),
  ]);
  expectOrder(data, ["home", "journey", "about"], ["journey"]);
  expectOrder(draft(data.sections, { journey: [] }), ["home", "about"], []);
});

test("a label change affects presentation only", () => {
  const renamed = { ...section("about"), navigationLabel: "About Hasala" };
  const data = draft([renamed, section("home")]);
  expectOrder(data, ["home", "about"]);
  assert.deepEqual(resolve(data).items[1], { id: "about", navigationLabel: "About Hasala" });
  assert.equal(sectionHref(resolve(data).items[1].id), "#about");
});

test("populated sections without a renderer are reported and skipped in place", () => {
  const data = draft([
    section("work"), section("journey"), section("skills"), section("about"), section("certifications"),
  ], {
    projects: [{ id: "test", slug: "test", title: "T", summary: "S", description: "D",
      role: "R", technologies: [], problem: "P", solution: "S", visible: true, featured: false, gallery: [] }],
    skills: [{ id: "test", title: "T", visible: true, skills: [{ id: "s", name: "S", example: "E", visible: true }] }],
    certifications: [{ id: "test", title: "T", issuer: "I", visible: true }],
  });
  assert.equal(getNavigationItems(data).length, 5);
  assert.deepEqual(resolve(data).skipped, ["work", "skills", "certifications"]);
  expectOrder(data, ["journey", "about"]);
});

test("social-only Contact is eligible for content but unsupported by the email renderer", () => {
  const socialLinks = [{ id: "link", label: "Test", platform: "Test", url: "https://example.org", visible: true }];
  const data = draft([section("contact")], { socialLinks });
  delete data.email;
  assert.ok(isSectionVisible(validated(data), "contact"));
  assert.deepEqual(resolve(data).skipped, ["contact"]);
  expectOrder(data, []);
  const disabled = draft([section("contact", false)], { socialLinks });
  expectOrder(disabled, []);
  assert.deepEqual(getVisibleSocialLinks(disabled), socialLinks);
});

function freeze(value: unknown): void {
  if (!value || typeof value !== "object") return;
  for (const child of Object.values(value)) freeze(child);
  Object.freeze(value);
}

test("deeply frozen drafts are repeatable and isolated", () => {
  const first = draft([section("about"), section("home")]);
  const second = draft([section("journey")]);
  const copy = structuredClone(first);
  freeze(first);
  freeze(second);
  const before = resolve(first);
  expectOrder(second, ["journey"]);
  assert.deepEqual(resolve(first), before);
  assert.deepEqual(first, copy);
});

test("the validated portfolio resolves against its own configured visibility and labels", t => {
  const { sections, items } = resolve(profile);
  for (const section of sections) {
    assert.ok(isSectionVisible(profile, section.id));
    assert.ok(hasSectionContent(profile, section.id));
  }
  const ids = sections.map(s => s.id);
  if (ids.includes("home")) assert.equal(ids[0], "home");
  assert.deepEqual(items.map(s => s.id), sections.filter(s => s.showInNavigation).map(s => s.id));
  t.diagnostic(JSON.stringify({ ids, links: items.map(s => [s.navigationLabel, sectionHref(s.id)]) }));
});

test("active selection handles no targets, a single tall section and page edges", () => {
  assert.equal(activeSectionAt([], 360, undefined), undefined);
  assert.equal(activeSectionAt([], 360, "bottom"), undefined);
  assert.equal(activeSectionAt([{ id: "about", top: -1800 }], 360, undefined), "about");
  const positions = [{ id: "home", top: 0 }, { id: "about", top: 100 }, { id: "journey", top: 750 }] as const;
  assert.equal(activeSectionAt(positions, 360, "top"), "home");
  assert.equal(activeSectionAt(positions, 360, undefined), "about");
  assert.equal(activeSectionAt(positions, 360, "bottom"), "journey");
});

test("the last start at the line wins ties, including a short unlisted section", () => {
  const positions = [{ id: "home", top: -200 }, { id: "about", top: 360 }, { id: "journey", top: 365 }] as const;
  assert.equal(activeSectionAt(positions, 359, undefined), "home");
  const active = activeSectionAt(positions, 360, undefined);
  assert.equal(active, "about");
  const { items } = resolve(draft([section("home"), section("about", true, false), section("journey")]));
  assert.ok(!items.some(item => item.id === active));
  assert.equal(activeSectionAt([...positions, { id: "contact", top: 365 }], 365, undefined), "contact");
});
