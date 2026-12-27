import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import type { PortfolioContent, Project } from "../lib/content/types.ts";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { isMediaPath, resolveMediaPath } from "../lib/media/paths.ts";
import { collectMediaReferences } from "../lib/media/references.ts";
import { auditMedia } from "../scripts/audit-media.mts";

const data = JSON.parse(readFileSync(new URL("../content/portfolio.json", import.meta.url), "utf8"));
const { portrait, cv, ...rest } = data;
const empty: PortfolioContent = { ...rest, projects: [], certifications: [], skills: [], illustrations: {}, seo: {} };
const image = { src: "gallery/a.2.PNG", width: 2, height: 3, alt: "White rectangle" };
const pair = { light: image, dark: image };
const project: Project = {
  id: "p", slug: "p", title: "T", summary: "S", description: "D", role: "R",
  technologies: [], problem: "P", solution: "S", featured: false, visible: false, gallery: [],
};
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAADklEQVQImWP4DwYMKBQAvFgR76SJ/u4AAAAASUVORK5CYII=", "base64");

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "portfolio-media-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const media = join(root, "public/media");
  mkdirSync(join(media, "gallery"), { recursive: true });
  return { root, media };
}

test("root and nested deployment paths apply the media prefix once", () => {
  for (const base of ["", "/", "/hasala-portfolio", "/hasala-portfolio/", "/sites/v1.2"]) {
    const prefix = base.replace(/\/$/, "") + "/media/";
    for (const path of [image.src, "projects/p/screen.webp", "documents/cv.pdf"]) {
      const url = resolveMediaPath(path, base);
      assert.equal(url, prefix + path);
      assert.throws(() => resolveMediaPath(url, base), TypeError);
    }
  }
  for (const base of ["repo", "//", "//host", "/a//b", "/..", "/%2f", "/x?", "/x#"]) {
    assert.throws(() => resolveMediaPath(image.src, base), TypeError);
  }
});

test("all v1 extensions retain case and media kind", () => {
  for (const ext of ["png", "JPG", "jpeg", "WebP", "avif", "gif", "svg"]) {
    assert.ok(isMediaPath("x." + ext, "image"));
    assert.throws(() => resolveMediaPath("x." + ext, "", "pdf"));
  }
  assert.ok(isMediaPath("cv.PDF", "pdf"));
  assert.throws(() => resolveMediaPath("cv.PDF", "", "image"));
});

test("validator, resolver and audit reject unsafe and unsupported references", async t => {
  const { root } = fixture(t);
  for (const src of ["../a.png", "a//b.png", "a\\b.png", "/media/a.png", "//host/a.png", "C:/a.png",
    "%2e%2e/a.png", "%252f/a.png", "data:x.png", "file:a.png", "https://host/a.png",
    "a.png?x", "a#b.png", "a\n.png", "a\0.png", "x.bmp", "./a.png"]) {
    assert.throws(() => resolveMediaPath(src));
    const input = { ...empty, projects: [{ ...project, gallery: [image, { ...image, src }] }] };
    assert.equal(validatePortfolioContent(input).success, false);
    const { errors } = await auditMedia(input, root);
    assert.ok(errors.some(e => e.path === "projects[0].gallery[1].src" && e.code === "INVALID_PATH"));
  }
});

test("empty options, empty galleries and .gitkeep are normal", async t => {
  const { root, media } = fixture(t);
  writeFileSync(join(media, ".gitkeep"), "");
  const report = await auditMedia({ ...empty, projects: [project] }, root);
  assert.deepEqual(report.errors, []);
  assert.equal(report.references, 0);
  assert.equal(report.files, 0);
});

test("hidden nested references and duplicates use exact property paths", async t => {
  const { root, media } = fixture(t);
  writeFileSync(join(media, image.src), png);
  const seo = { socialImage: image };
  const input = {
    ...empty, portrait: { photo: image, sketch: pair }, illustrations: { desk: pair, bridge: pair, envelope: pair },
    skills: [{ id: "g", title: "G", visible: false, illustration: pair, skills: [] }],
    projects: [{ ...project, screenshot: image, sketch: pair, gallery: [image, image], seo }],
    certifications: [{ id: "c", title: "C", issuer: "I", visible: false, preview: image }], seo,
  };
  const report = await auditMedia(input, root);
  assert.deepEqual(report.errors, []);
  assert.equal(report.files, 1);
  assert.equal(report.references, 19);
  assert.equal(report.duplicates.length, 1);
  assert.deepEqual(report.duplicates[0].paths, collectMediaReferences(input).map(r => r.path));
  for (const path of ["skills[0].illustration.dark.src", "projects[0].gallery[1].src",
    "projects[0].seo.socialImage.src", "certifications[0].preview.src", "illustrations.bridge.light.src"]) {
    assert.ok(report.duplicates[0].paths.includes(path));
  }
});

test("missing files, case differences and directories fail, unused files survive", async t => {
  const { root, media } = fixture(t);
  mkdirSync(join(media, "cv.pdf"));
  writeFileSync(join(media, "gallery/a.2.png"), png);
  const report = await auditMedia({ ...empty, cv: "cv.pdf", illustrations: { desk: { light: image } } }, root);
  assert.deepEqual(report.errors.map(e => e.path), ["cv", "illustrations.desk.light.src"]);
  assert.deepEqual(report.unused, ["gallery/a.2.png"]);
  assert.deepEqual(readFileSync(join(media, report.unused[0])), png);
});

test("invalid and mismatched dimensions identify the offending asset", async t => {
  const { root, media } = fixture(t);
  writeFileSync(join(media, image.src), png);
  for (const width of [0, -1, 1.2, 20]) {
    const report = await auditMedia({ ...empty, seo: { socialImage: { ...image, width } } }, root);
    if (width === 20 && report.warnings[0]?.code === "UNCHECKED_SIZE") {
      t.diagnostic("No optional metadata reader available");
      continue;
    }
    assert.equal(report.errors[0].code, width === 20 ? "SIZE_MISMATCH" : "INVALID_NUMBER");
  }
});

test("file and directory symlinks cannot supply public assets", async t => {
  const { root, media } = fixture(t);
  writeFileSync(join(root, "outside.png"), png);
  symlinkSync(root, join(media, "link"), "dir");
  symlinkSync(join(root, "outside.png"), join(media, "photo.png"));
  const gallery = ["photo.png", "link/outside.png"].map(src => ({ ...image, src }));
  const report = await auditMedia({ ...empty, projects: [{ ...project, gallery }] }, root);
  assert.equal(report.files, 0);
  assert.equal(report.errors.filter(e => e.code === "UNSAFE_ENTRY").length, 2);
  assert.equal(report.errors.filter(e => e.code === "MISSING_FILE").length, 2);
});

test("the media directory itself cannot be a symlink", async t => {
  const { root, media } = fixture(t);
  const site = join(root, "site");
  mkdirSync(join(site, "public"), { recursive: true });
  symlinkSync(media, join(site, "public/media"), "dir");
  assert.equal((await auditMedia(empty, site)).errors[0].code, "UNSAFE_ROOT");
});

test("the media audit checks each responsive studio portrait file", async t => {
  const { root } = fixture(t);
  const photo = { ...image, src: "portraits/hasala-studio.webp", width: 1440, height: 1440 };
  const report = await auditMedia({ ...empty, portrait: { photo, sketch: { light: image } } }, root);
  assert.ok(report.errors.some(e => e.code === "MISSING_FILE" && e.message.endsWith("hasala-studio-480.webp")));
  assert.ok(report.errors.some(e => e.code === "MISSING_FILE" && e.message.endsWith("hasala-studio-800.webp")));
});
