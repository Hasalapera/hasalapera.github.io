import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import nextEnv from "@next/env";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { getVisibleProjects, getVisibleSections } from "../lib/content/selectors.ts";
import { canonicalUrl, imageUrl, siteConfig } from "../lib/seo/urls.ts";
import { discoveryFiles } from "../lib/seo/discovery.ts";
import { adminEntry } from "../lib/content/admin-origin.ts";

nextEnv.loadEnvConfig(process.cwd(), false);
const site = siteConfig(process.env);
const output = process.argv[2] ?? "out";
const read = (path: string) => readFile(join(output, path), "utf8");
const result = validatePortfolioContent(JSON.parse(await readFile("content/portfolio.json", "utf8")));
if (!result.success) throw Error("Invalid portfolio input");
const data = result.data;
const projects = getVisibleProjects(data);
const expected = discoveryFiles(site, projects.map(p => p.slug));

async function checkFile(path: string, value?: string) {
  if (value !== undefined) assert.ok(await read(path) === value, "Unexpected contents in " + path);
  else assert.ok(!existsSync(join(output, path)), "Unexpected " + path);
}
await checkFile("sitemap.xml", expected?.sitemap);
await checkFile("robots.txt", expected?.robots);
await checkFile("admin/index.html", adminEntry(process.env.ADMIN_ORIGIN));
assert.ok((await stat(join(output, "404.html"))).size > 0);

const home = await read("index.html");
const ids = Array.from(home.matchAll(/<section\b[^>]*\bid="([^"]+)"/g), m => m[1]);
assert.deepEqual(ids.sort(), getVisibleSections(data).map(s => s.id).sort());
for (const [, target] of home.matchAll(/<a\b[^>]*href="#([^"]+)"/g))
  assert.ok(ids.includes(target), "Missing section " + target);

for (const slug of [undefined, ...projects.map(p => p.slug)]) {
  const html = slug ? await read("projects/" + slug + "/index.html") : home;
  const canonical = canonicalUrl(site, slug);
  if (canonical) assert.ok(html.includes('rel="canonical" href="' + canonical + '"'), "Wrong canonical URL");
  const image = slug ? projects.find(p => p.slug === slug)?.seo?.socialImage : data.seo.socialImage;
  if (image && canonical) assert.ok(html.includes('property="og:image" content="' + imageUrl(site, image.src) + '"'));
  assert.ok(html.includes('name="robots" content="' + (site.indexable ? "index, follow" : "noindex, nofollow") + '"'));
  const paths = new Set(Array.from(html.matchAll(/\b(?:src|href)="(\/[^"]*)"/g), m => m[1]));
  for (const [, candidates] of html.matchAll(/\bsrcset="([^"]+)"/gi)) {
    for (const candidate of candidates.split(",")) {
      const source = candidate.trim().split(/\s+/)[0];
      if (source.startsWith("/")) paths.add(source);
    }
  }
  for (const src of paths) {
    const path = src.split(/[?#]/)[0];
    assert.ok(path.startsWith(site.basePath + "/"), "Mount mismatch " + path);
    const local = decodeURI(path.slice(site.basePath.length + 1));
    assert.ok(!local.split("/").includes(".."));
    const file = local === "" || local.endsWith("/") ? local + "index.html" : local;
    assert.ok((await stat(join(output, file))).isFile(), "Missing " + file);
  }
}

// Flag accidental inclusion of private configuration or editor code.
for (const file of await readdir(output, { recursive: true })) {
  if (!/\.(html|js|json|txt)$/i.test(file)) continue;
  assert.ok(!/GITHUB_CLIENT_SECRET|BEGIN (?:RSA |EC )?PRIVATE KEY|__Host-owner|\/login\/oauth\/access_token/.test(await read(file)), "Review private markers in " + file);
}
console.log("Export verified", output, ids.length, "sections,", projects.length, "project pages");
