import { validatePortfolioContent } from "../lib/content/validate.ts";
import { getVisibleProjects } from "../lib/content/selectors.ts";
import { adminEntry } from "../lib/content/admin-origin.ts";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { discoveryFiles } from "../lib/seo/discovery.ts";
import { siteConfig } from "../lib/seo/urls.ts";

// Read the same production environment files as Next in this npm subprocess.
nextEnv.loadEnvConfig(process.cwd(), false);
const result = validatePortfolioContent(JSON.parse(await readFile("content/portfolio.json", "utf8")));
if (!result.success) throw Error("Invalid content during SEO export");
const slugs = getVisibleProjects(result.data).map(project => project.slug);
for (const slug of slugs) {
  if (!(await stat("out/projects/" + slug + "/index.html")).isFile()) throw Error("Missing export for " + slug);
}
const files = discoveryFiles(siteConfig(process.env), slugs);
if (files) {
  await writeFile("out/sitemap.xml", files.sitemap, { flag: "wx" });
  if (files.robots) await writeFile("out/robots.txt", files.robots, { flag: "wx" });
}

const entry = adminEntry(process.env.ADMIN_ORIGIN);
if (entry) {
  await mkdir("out/admin", { recursive: true });
  await writeFile("out/admin/index.html", entry, { flag: "wx" });
}
