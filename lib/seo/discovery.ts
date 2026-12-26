import { canonicalUrl, type SiteConfig } from "./urls.ts";

// Only include slugs confirmed in the static output.
export function discoveryFiles(site: SiteConfig, slugs: readonly string[] = []) {
  const home = canonicalUrl(site);
  if (!site.indexable || !home) return undefined;
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url><loc>' + home + '</loc></url>',
    ...Array.from(new Set(slugs), slug => '  <url><loc>' + canonicalUrl(site, slug) + '</loc></url>'),
    '</urlset>',
    '',
  ].join("\n");
  const robots = site.basePath ? undefined : "User-agent: *\nAllow: /\nSitemap: " + home + "sitemap.xml\n";
  return { sitemap, robots };
}
