import { canonicalUrl, type SiteConfig } from "./urls.ts";

// Only the homepage has an implemented public route. The validated origin and
// mount contain no XML delimiters. Never add slugs from the content alone.
export function discoveryFiles(site: SiteConfig) {
  const home = canonicalUrl(site);
  if (!site.indexable || !home) return undefined;
  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    '  <url><loc>' + home + '</loc></url>',
    '</urlset>',
    '',
  ].join("\n");
  const robots = site.basePath ? undefined : "User-agent: *\nAllow: /\nSitemap: " + home + "sitemap.xml\n";
  return { sitemap, robots };
}
