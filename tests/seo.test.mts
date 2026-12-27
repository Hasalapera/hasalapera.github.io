import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { PortfolioContent, Project } from "../lib/content/types.ts";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { discoveryFiles } from "../lib/seo/discovery.ts";
import { homepageMetadata, personData, projectMetadata, serializeJsonLd } from "../lib/seo/metadata.ts";
import { canonicalUrl, imageUrl, siteConfig } from "../lib/seo/urls.ts";

function validated(input: unknown) {
  const result = validatePortfolioContent(input);
  if (!result.success) assert.fail(JSON.stringify(result.errors));
  return result.data;
}

const real = validated(JSON.parse(readFileSync(new URL("../content/portfolio.json", import.meta.url), "utf8")));
const preview = siteConfig({});
const env = { SITE_ORIGIN: "https://example.com/", SEO_INDEXABLE: "true" };
const root = siteConfig(env);
const mounted = siteConfig({ ...env, NEXT_PUBLIC_BASE_PATH: "/hasala-portfolio" });
const base = "https://example.com/hasala-portfolio/";
const asset = { src: "illustrations/share.png", width: 1200, height: 630, alt: "Fixture image" };
const seo = { title: "Custom title", description: "Custom description", socialImage: asset };
const project: Project = {
  id: "p", visible: true, slug: "my-project", title: "Demo", summary: "Short", description: "Long",
  role: "Role", technologies: [], problem: "Problem", solution: "Solution", featured: false, gallery: [],
};

function fixture(changes: Partial<PortfolioContent> = {}) {
  const data = { ...real, seo: {}, projects: [], socialLinks: [],
    sections: (["home", "work", "about"] as const).map(id => ({
      id, title: id, navigationLabel: id, visible: true, showInNavigation: true,
    })), ...changes };
  return validated(JSON.parse(JSON.stringify(data)));
}

test("approved title and biography remain defaults without mutating the input", () => {
  const p = fixture({ about: real.about ?? "Biography" });
  const snapshot = structuredClone(p);
  const meta = homepageMetadata(p, preview);
  assert.equal(meta.title, p.name + " | " + p.headline.join(" × "));
  assert.equal(meta.description, p.about);
  assert.equal(meta.openGraph.siteName, p.name);
  assert.equal(meta.openGraph.type, "website");
  assert.deepEqual(p, snapshot);
});

test("SEO overrides are independent, untruncated and shared across cards", () => {
  const long = "A long description. ".repeat(30);
  for (const fields of [{ title: seo.title }, { description: long }, seo]) {
    const p = fixture({ seo: fields, about: "Public biography" });
    const meta = homepageMetadata(p, mounted);
    for (const result of [meta, meta.openGraph, meta.twitter]) {
      assert.equal(result.title, p.seo.title ?? p.name + " | " + p.headline.join(" × "));
      assert.equal(result.description, p.seo.description ?? p.about);
    }
  }
});

test("absent or hidden biography and hidden hero do not enter derived descriptions", () => {
  const p = fixture({ about: "Hidden text" });
  const hidden = fixture({ about: p.about, sections: p.sections.map(s => ({ ...s, visible: false })) });
  assert.equal(homepageMetadata(hidden, root).description, hidden.name);
  assert.equal(personData(hidden, root), undefined);
  const noBio = fixture({ about: undefined });
  assert.equal(homepageMetadata(noBio, root).description, homepageMetadata(noBio, root).title);
  assert.equal(personData(noBio, root)?.description, undefined);
  const noAbout = fixture({ about: p.about, sections: p.sections.filter(s => s.id !== "about") });
  assert.doesNotMatch(JSON.stringify([homepageMetadata(noAbout, root), personData(noAbout, root)]), /Hidden text/);
});

test("canonical routes normalize mount and origin once and exclude fragments", () => {
  assert.equal(canonicalUrl(root), "https://example.com/");
  for (const mount of ["/hasala-portfolio", "/hasala-portfolio/"]) {
    const site = siteConfig({ SITE_ORIGIN: "https://EXAMPLE.com:443", NEXT_PUBLIC_BASE_PATH: mount });
    assert.equal(canonicalUrl(site), base);
    assert.equal(canonicalUrl(site, project.slug), base + "projects/my-project/");
  }
  for (const route of ["#about", "a/b", "/hasala-portfolio/", "../x", "x?key", ""]) {
    assert.throws(() => canonicalUrl(mounted, route));
  }
  for (const mount of ["//host", "/a//b", "/%2e", "/../a", "/a#x"]) {
    assert.throws(() => siteConfig({ NEXT_PUBLIC_BASE_PATH: mount }));
  }
});

test("invalid, local and ambiguous production origins fail without echoing credentials", () => {
  for (const value of ["http://example.com", "ftp://example.com", "example.com", "https://",
    "https://user:secret@example.com", "https://@example.com", "https://example.com/path",
    "https://example.com/a/../", "https://example.com?", "https://example.com#x", "https://localhost",
    "https://127.0.0.1", "https://bad..host", "https://example.com:99999", "https://example.com\\path"]) {
    assert.throws(() => siteConfig({ SITE_ORIGIN: value }), /^TypeError: SITE_ORIGIN must be an HTTPS origin with a public hostname\.$/);
  }
});

test("without an origin no URL or social image is invented", () => {
  const p = fixture({ seo });
  const meta = homepageMetadata(p, preview);
  assert.equal(meta.alternates, undefined);
  assert.equal(meta.openGraph.url, undefined);
  assert.equal(meta.openGraph.images, undefined);
  assert.equal(meta.twitter.card, "summary");
  assert.equal(personData(p, preview)?.url, undefined);
  assert.equal(canonicalUrl(preview), undefined);
});

test("social images use the existing media resolver, absolute paths, alt and dimensions", () => {
  for (const site of [root, mounted]) {
    const meta = homepageMetadata(fixture({ seo }), site);
    const home = canonicalUrl(site);
    const url = home + "media/" + asset.src;
    assert.equal(meta.alternates?.canonical, home);
    assert.equal(meta.openGraph.url, home);
    assert.deepEqual(meta.openGraph.images, [{ url, width: 1200, height: 630, alt: asset.alt }]);
    assert.equal(meta.twitter.card, "summary_large_image");
    assert.deepEqual(meta.twitter.images, [{ url, alt: asset.alt }]);
    assert.throws(() => imageUrl(site, "../image.png"));
  }
});

test("summary card omits image properties and unconfigured accounts", () => {
  const meta = homepageMetadata(fixture(), root);
  assert.equal(meta.twitter.card, "summary");
  assert.ok(!("images" in meta.twitter) && !("images" in meta.openGraph));
  assert.ok(!("creator" in meta.twitter) && !("site" in meta.twitter));
});

test("Person contains only approved fields, a genuine photo reference and visible profiles", () => {
  const link = { id: "a", visible: true, label: "Account", platform: "Test", url: "https://example.org/a" };
  const p = fixture({ about: "Bio", email: "private@example.org", seo,
    portrait: { photo: { ...asset, src: "photo.jpg" }, sketch: { light: asset } },
    socialLinks: [link, { ...link, id: "b", visible: false, url: "https://example.org/b" }] });
  assert.deepEqual(personData(p, mounted), {
    "@context": "https://schema.org", "@type": "Person", name: p.name, description: "Bio",
    url: base, image: base + "media/photo.jpg", sameAs: [link.url],
  });
  assert.deepEqual(personData(fixture({ about: undefined, portrait: undefined }), preview), {
    "@context": "https://schema.org", "@type": "Person", name: p.name,
  });
});

test("JSON-LD round trips script delimiters as inert text", () => {
  const data = personData(fixture({ name: "Name </ScRiPt>", about: "</script><script>alert(1)</script>" }), preview);
  assert.ok(data);
  const output = serializeJsonLd(data);
  assert.ok(!output.includes("<"));
  assert.deepEqual(JSON.parse(output), data);
});

test("indexing requires explicit opt-in and an origin", () => {
  for (const site of [preview, siteConfig({ SITE_ORIGIN: env.SITE_ORIGIN, SEO_INDEXABLE: "false" })]) {
    assert.deepEqual(homepageMetadata(real, site).robots, { index: false, follow: false });
    assert.equal(discoveryFiles(site), undefined);
  }
  assert.throws(() => siteConfig({ SEO_INDEXABLE: "true" }));
  assert.throws(() => siteConfig({ ...env, SEO_INDEXABLE: "yes" }));
  assert.deepEqual(homepageMetadata(real, root).robots, { index: true, follow: true });
});

test("only the implemented homepage enters the sitemap and robots belongs at origin root", () => {
  for (const site of [root, mounted]) {
    const files = discoveryFiles(site);
    assert.ok(files);
    assert.deepEqual(files.sitemap.match(/<loc>.*?<\/loc>/g), ["<loc>" + canonicalUrl(site) + "</loc>"]);
    assert.doesNotMatch(files.sitemap, /projects|admin|#|lastmod/);
  }
  assert.match(discoveryFiles(root)!.robots!, /Sitemap: https:\/\/example.com\/sitemap.xml/);
  assert.equal(discoveryFiles(mounted)?.robots, undefined);
});

test("future projects derive their own SEO independently of homepage overrides", () => {
  const p = fixture({ projects: [project], seo });
  const meta = projectMetadata(p, mounted, project.slug);
  assert.ok(meta);
  assert.equal(meta.title, project.title + " | " + p.name);
  assert.equal(meta.description, project.summary);
  assert.equal(meta.twitter.card, "summary");
  assert.equal(meta.openGraph.url, base + "projects/my-project/");
  const custom = projectMetadata(fixture({ projects: [{ ...project, seo }] }), root, project.slug);
  assert.equal(custom?.title, seo.title);
  assert.equal(custom?.description, seo.description);
  assert.equal(custom?.twitter.card, "summary_large_image");
});

test("missing, hidden and disabled projects cannot supply public metadata", () => {
  const hidden = fixture({ projects: [{ ...project, visible: false }] });
  const disabled = fixture({ projects: [project], sections: [] });
  assert.equal(projectMetadata(hidden, root, project.slug), undefined);
  assert.equal(projectMetadata(disabled, root, project.slug), undefined);
  assert.equal(projectMetadata(fixture(), root, project.slug), undefined);
});

test("the mounted sitemap lists confirmed project routes once in portfolio order", () => {
  const files = discoveryFiles(mounted, ["second", "first", "second"]);
  assert.deepEqual(files?.sitemap.match(/<loc>.*?<\/loc>/g), [
    "<loc>https://example.com/hasala-portfolio/</loc>",
    "<loc>https://example.com/hasala-portfolio/projects/second/</loc>",
    "<loc>https://example.com/hasala-portfolio/projects/first/</loc>",
  ]);
});

test("GitHub user Pages builds infer a canonical host without enabling indexing", () => {
  const ci = { GITHUB_ACTIONS: "true", GITHUB_REPOSITORY: "Owner/owner.github.io" };
  const result = siteConfig(ci);
  assert.equal(result.origin, "https://owner.github.io");
  assert.equal(result.indexable, false);
  assert.equal(siteConfig({ ...ci, SITE_ORIGIN: "https://example.org" }).origin, "https://example.org");
  assert.equal(siteConfig({ ...ci, GITHUB_REPOSITORY: "Owner/portfolio" }).origin, undefined);
  assert.equal(siteConfig({ GITHUB_REPOSITORY: ci.GITHUB_REPOSITORY }).origin, undefined);
});
