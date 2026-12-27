import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { after, before, test } from "node:test";
import { createElement, type ComponentType } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { JourneyEntry, PortfolioContent, SectionId } from "../lib/content/types.ts";
import { validatePortfolioContent } from "../lib/content/validate.ts";

const root = resolve(import.meta.dirname, "..");
const require = createRequire(import.meta.url);
const cache = join(root, ".cache");
mkdirSync(cache, { recursive: true });
const scratch = mkdtempSync(join(cache, "render-"));
const compiled = join(scratch, "compiled");
after(() => rmSync(scratch, { recursive: true, force: true }));

// Node runs TypeScript tests directly but needs JSX compiled. Only the browser
// checks exercise CSS. Keep each fixture and its module cache isolated.
before(() => {
  execFileSync(process.execPath, [
    require.resolve("typescript/bin/tsc"), "--outDir", compiled, "--module", "commonjs",
    "--target", "es2022", "--jsx", "react-jsx", "--strict", "--skipLibCheck",
    "--rewriteRelativeImportExtensions", "--types", "next", "--esModuleInterop", "--resolveJsonModule", "app/HomePage.tsx",
  ], { cwd: root, stdio: "inherit" });
  for (const file of ["app/page", "components/sections/Portfolio", "components/sections/Skills", "components/layout/SectionFrame", "components/layout/StudioRail"]) {
    writeFileSync(join(compiled, file + ".module.css"), "");
  }
});

function render(journey: readonly JourneyEntry[], overrides: Partial<PortfolioContent> = {}) {
  const dir = mkdtempSync(join(scratch, "case-"));
  cpSync(compiled, dir, { recursive: true });
  const file = join(dir, "content/portfolio.json");
  const result = validatePortfolioContent(JSON.parse(readFileSync(file, "utf8")));
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  const fixture: PortfolioContent = {
    ...result.data, journey, portrait: undefined, cv: undefined, email: undefined, socialLinks: [],
    sections: (["home", "about", "journey", "contact"] as const).map(id => ({
      id, title: id, navigationLabel: id, visible: true, showInNavigation: true,
    })),
    ...overrides,
  };
  writeFileSync(file, JSON.stringify(fixture));
  const Page: ComponentType = require(join(dir, "app/HomePage.js")).default;
  return renderToStaticMarkup(createElement(Page));
}

const entry: JourneyEntry = {
  id: "entry-b", type: "education", title: "Item B", place: "Test", current: true, visible: true,
};

test("the server renders visible Journey entries in owner order", () => {
  const html = render([
    entry,
    { ...entry, id: "hidden", visible: false, title: "Hidden item" },
    { ...entry, id: "entry-a", title: "Item A", type: "experience" },
  ]);
  assert.match(html, /href="#journey"/);
  assert.match(html, /id="journey".*<h3>Item B<\/h3>.*<h3>Item A<\/h3>/s);
  assert.ok(!html.includes("Hidden item"));
});

test("absent actions and empty sections leave no dangling links", () => {
  const html = render([{ ...entry, visible: false }], { about: undefined, interests: [] });
  assert.match(html, /href="#home"/);
  assert.match(html, /id="home"/);
  assert.doesNotMatch(html, /(?:href="#|id=")(about|journey|contact)"|mailto:|<img |href="[^"]+\.pdf"/);
  assert.doesNotMatch(html, /type="range"|Drag to explore|↔/);
});

test("disabled sections with content stay out of the page and rail", () => {
  const sections = (["about", "journey", "contact"] as const).map(id => ({
    id, title: id, navigationLabel: id, visible: false, showInNavigation: true,
  }));
  const html = render([entry], { sections, about: "Hidden biography", email: "test@example.org" });
  assert.doesNotMatch(html, /Hidden biography|Item B|test@example\.org|href="#(about|journey|contact)"/);
});

test("optional media and Contact use the configured path and accessible labels", () => {
  const image = { src: "test.webp", width: 20, height: 30, alt: "Test image" };
  const html = render([], {
    email: "test@example.org", cv: "test.pdf",
    portrait: { photo: image, sketch: { light: { ...image, src: "test-sketch.webp", alt: "" } } },
  });
  const media = (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/media/";
  assert.ok(html.includes('href="' + media + 'test.pdf"'));
  assert.ok(html.includes('src="' + media + 'test.webp"'));
  assert.ok(html.includes('src="' + media + 'test-sketch.webp"'));
  assert.match(html, /<img [^>]*alt="Test image"/);
  assert.match(html, /<img [^>]*alt=""/);
  assert.match(html, /href="#contact"/);
  assert.match(html, /id="contact".*href="mailto:test@example\.org"/s);
});

function configured(...ids: SectionId[]) {
  return ids.map(id => ({
    id, title: "Title " + id, navigationLabel: "Link " + id, visible: true, showInNavigation: true,
  }));
}

function checkDestinations(html: string, order: SectionId[], menu = order) {
  const ids = Array.from(html.matchAll(/<section\b[^>]* id="([^"]+)"/g), m => m[1]);
  const rail = html.match(/<nav\b.*?<\/nav>/s)?.[0] ?? "";
  const links = Array.from(rail.matchAll(/href="#([^"]*)"/g), m => m[1]);
  assert.deepEqual(ids, order);
  assert.deepEqual(links, menu);
  assert.equal(new Set(ids).size, ids.length);
  assert.equal(new Set(links).size, links.length);
  for (const [, id] of html.matchAll(/<a\b[^>]*href="#([^"]*)"/g)) {
    assert.equal(ids.filter(target => target === id).length, 1);
  }
}

test("the registry promotes Home, keeps owner order and uses configured labels and stable anchors", () => {
  const sections = configured("journey", "about", "home", "contact");
  sections[1].navigationLabel = "About Hasala";
  const html = render([entry], { sections, about: "Text", email: "test@example.org" });
  checkDestinations(html, ["home", "journey", "about", "contact"]);
  assert.match(html, /href="#about"[^>]*aria-label="About Hasala"/);
  assert.match(html, /<h2 id="about-title">Title about<\/h2>/);
  assert.match(html, /href="#about">About Hasala/);
});

test("unlisted destinations still render, including interests without a biography", () => {
  const sections = configured("journey", "about", "contact");
  sections[0].showInNavigation = false;
  sections[2].showInNavigation = false;
  const html = render([entry], {
    sections, about: undefined, interests: ["Interest"], email: "test@example.org",
  });
  checkDestinations(html, ["journey", "about", "contact"], ["about"]);
  assert.match(html, /<em>Interest<\/em>/);
  assert.doesNotMatch(html, /href="#home"/);
});

test("hidden and empty sections remove dependent links including the Hero shortcut", () => {
  const sections = configured("home", "about", "journey");
  sections[1].visible = false;
  checkDestinations(render([], { sections, about: "Hidden" }), ["home"]);
  sections[0].visible = false;
  checkDestinations(render([entry], { sections }), ["journey"]);
});

test("an empty menu keeps the theme button without an empty navigation landmark", () => {
  const sections = configured("journey", "home").map(s => ({ ...s, showInNavigation: false }));
  const footer = { visible: false, showName: false, showBackToTop: false };
  for (const html of [render([entry], { sections, footer }), render([], { sections: [], footer })]) {
    assert.doesNotMatch(html, /<nav\b|<a\b[^>]*href="#/);
    assert.match(html, /<button [^>]*aria-pressed=/);
  }
});

test("all populated sections including social-only Contact have working destinations", () => {
  const html = render([entry], {
    sections: configured("work", "skills", "journey", "certifications", "contact"),
    projects: [{ id: "p", slug: "test", title: "T", summary: "S", description: "D", role: "R",
      technologies: [], problem: "P", solution: "S", visible: true, featured: false, gallery: [] }],
    skills: [{ id: "g", title: "G", visible: true, skills: [{ id: "s", name: "S", example: "E", visible: true }] }],
    certifications: [{ id: "c", title: "C", issuer: "I", visible: true }],
    socialLinks: [{ id: "l", label: "Test", platform: "Test", url: "https://example.org", visible: true }],
  });
  checkDestinations(html, ["work", "skills", "journey", "certifications", "contact"]);
  assert.match(html, /href="[^"]*\/projects\/test\/"/);
  assert.match(html, /href="https:\/\/example.org"/);
  assert.doesNotMatch(html, /mailto:/);
});

test("portrait dimensions, loading, descriptions and paired sketch layers survive static rendering", () => {
  const photo = { src: "portraits/photo.jpg", alt: "Fixture photo", width: 24, height: 36 };
  const light = { ...photo, src: "day.png", alt: "" };
  const dark = { ...photo, src: "night.png", alt: "" };
  for (const sketch of [{ light }, { light, dark }]) {
    const html = render([], { portrait: { photo, sketch } });
    assert.doesNotMatch(html, /type="range"|Drag to explore|↔/);
    const images = html.match(/<img [^>]+>/g) ?? [];
    assert.equal(images.length, sketch.dark ? 3 : 2);
    assert.match(images[0], /loading="eager"/);
    assert.match(images[0], /alt="Fixture photo"/);
    for (const image of images) assert.match(image, /width="24" height="36"/);
    assert.match(html, /aria-hidden="true"[^>]*><img [^>]*day\.png/);
    assert.equal(images.some(tag => tag.includes("night.png")), !!sketch.dark);
    assert.ok(images.slice(1).every(tag => tag.includes(sketch.dark ? 'loading="lazy"' : 'loading="eager"')));
  }
});

test("each story section is named by its own visible heading after reordering", () => {
  const sections = configured("contact", "journey", "about");
  sections[2].title = "About & interests";
  const html = render([entry], { sections, email: "test@example.org", about: "Biography" });
  checkDestinations(html, ["contact", "journey", "about"]);
  const headings = [...html.matchAll(/<section id="([a-z]+)"[^>]*aria-labelledby="([^"]+)"[^>]*><div[^>]*><h2 id="([^"]+)">([^<]+)<\/h2>/g)];
  assert.deepEqual(headings.map(match => match.slice(1)), [
    ["contact", "contact-title", "contact-title", "Title contact"],
    ["journey", "journey-title", "journey-title", "Title journey"],
    ["about", "about-title", "about-title", "About &amp; interests"],
  ]);
  assert.doesNotMatch(html, /<p><\/p>/);
});

test("Sketch Stack preserves visible order, skips empty layers and works without artwork", () => {
  const sections = configured("skills");
  const item = { id: "a", name: "First tool", example: "First use", visible: true };
  const group = { id: "first", title: "First group", visible: true, skills: [item] };
  const excluded = [
    { ...group, id: "empty", title: "Empty group", skills: [] },
    { ...group, id: "private", title: "Hidden group", visible: false },
    { ...group, id: "filtered", title: "Filtered group", skills: [{...item, visible: false}] },
  ];
  assert.doesNotMatch(render([], { sections, skills: excluded }), /id="skills"|href="#skills"/);
  const html = render([], { sections, skills: [
    ...excluded, group, { ...group, id: "second", title: "Next group",
      skills: [{...item, name: "Next tool"}, {...item, id: "secret", visible: false, name: "Hidden tool"}] },
  ] });
  assert.match(html, /id="skills-title".*id="skill-detail".*First tool.*First use.*First group.*Next group.*Next tool/s);
  assert.doesNotMatch(html, /Empty group|Hidden group|Filtered group|Hidden tool/);
});

test("shelf art follows the topic, then visible names, without showing legacy uploads", () => {
  const group = (id: string, title: string, name: string) => ({
    id, title, visible: true,
    illustration: { light: { src: "old.png", width: 80, height: 80, alt: "Legacy" } },
    skills: [{ id: "primary", visible: true, name, example: "Example" },
      { id: "other", visible: false, name: "React", example: "Hidden" }],
  });
  const html = render([], { sections: configured("skills"), skills: [
    group("a", "FRONT-end", "Git"), group("b", "Back End", "Java"),
    group("c", "Storage", "SQL"), group("d", "Tools", "Git"),
    group("e", "Custom", "React"), group("f", "Custom", "Unknown"),
    group("g", "Cloud & DevOps", "Other"), group("h", "Mobile", "Other"),
    group("i", "UI/UX", "Other"),
  ] });
  assert.deepEqual(Array.from(html.matchAll(/data-sketch="([^"]+)"/g), match => match[1]),
    ["frontend", "backend", "database", "tools", "frontend", "code", "cloud", "mobile", "design"]);
  assert.doesNotMatch(html, /old\.png/);
});

test("certifications start collapsed with a sketch, optional links and no embedded document", () => {
  const html = render([], { sections: configured("certifications"), certifications: [
    { id: "one", title: "First", issuer: "Issuer A", visible: true, issueDate: "2023",
      expiryDate: "2030", credentialId: "ABC-123", verificationUrl: "https://example.org/check",
      preview: { src: "certificate.png", width: 120, height: 100, alt: "Sample" } },
    { id: "two", title: "Second", issuer: "Issuer B", visible: true },
    { id: "three", title: "Private", issuer: "Hidden", visible: false },
  ] });
  const section = html.match(/<section id="certifications"[\s\S]*?<\/section>/)?.[0] ?? "";
  assert.equal(section.match(/<summary>/g)?.length, 2);
  assert.match(section, /cert-pencil/);
  assert.match(section, /First.*Issuer A.*2023.*2030.*ABC-123.*certificate.png.*example.org\/check.*Second.*Issuer B/s);
  assert.doesNotMatch(section, /<img|<details[^>]* open|Private|Hidden/);
  assert.equal(section.match(/<a /g)?.length, 2);
});

test("studio layers share responsive sources and the high priority portrait fetch", () => {
  const photo = { src: "portraits/hasala-studio.webp", width: 1440, height: 1440, alt: "Studio" };
  const html = render([], { portrait: { photo, sketch: { light: { ...photo, alt: "" } } } });
  const images = html.match(/<img [^>]+>/g) ?? [];
  assert.equal(images.length, 2);
  for (const tag of images) {
    assert.match(tag, /srcset="[^"]*studio-480.webp 480w, [^"]*studio-800.webp 800w, [^"]*studio.webp 1440w"/i);
    assert.match(tag, /fetchpriority="high"/i);
  }
  for (const width of [480, 800, 1440]) {
    const suffix = width === 1440 ? "" : "-" + width;
    assert.ok(readFileSync(join(root, "public/media/portraits/hasala-studio" + suffix + ".webp")).length > 0);
  }
});

test("hero and footer names link to the homepage without a fragment", () => {
  const html = render([], { name: "Test Owner", footer: { visible: true, showName: true, showBackToTop: true } });
  const href = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "") + "/";
  const link = '<a href="' + href + '">Test Owner</a>';
  assert.ok(html.match(/<header>.*?<\/header>/s)?.[0].includes(link));
  assert.ok(html.match(/<footer[^>]*>.*?<\/footer>/s)?.[0].includes(link));
});
