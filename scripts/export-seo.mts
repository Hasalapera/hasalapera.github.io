import { writeFile } from "node:fs/promises";
import nextEnv from "@next/env";
import { discoveryFiles } from "../lib/seo/discovery.ts";
import { siteConfig } from "../lib/seo/urls.ts";

// Read the same production environment files as Next in this npm subprocess.
nextEnv.loadEnvConfig(process.cwd(), false);
const files = discoveryFiles(siteConfig(process.env));
if (files) {
  await writeFile("out/sitemap.xml", files.sitemap, { flag: "wx" });
  if (files.robots) await writeFile("out/robots.txt", files.robots, { flag: "wx" });
}
