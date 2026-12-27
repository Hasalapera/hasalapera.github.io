import { normalizeBasePath, resolveMediaPath } from "../media/paths.ts";

export interface SiteConfig {
  readonly origin?: string;
  readonly basePath: string;
  readonly indexable: boolean;
}

// Check the raw input first. URL normalization would hide paths such as /a/../.
function productionOrigin(input: string): string {
  const invalid = () => new TypeError("SITE_ORIGIN must be an HTTPS origin with a public hostname.");
  if (!/^https:\/\/[a-z0-9.-]+(?::[0-9]+)?\/?$/i.test(input)) throw invalid();
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw invalid();
  }
  const labels = url.hostname.split(".");
  if (labels.length < 2 || labels.some(part => !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part)) ||
      /(?:^|\.)(?:localhost|local|\d+)$/.test(url.hostname) || url.port === "0") throw invalid();
  return url.origin;
}

export function siteConfig(env: Readonly<Record<string, string | undefined>>): SiteConfig {
  // The approved workflow builds a root user site. Never infer indexing consent.
  const [owner, repository] = (env.GITHUB_REPOSITORY ?? "").toLowerCase().split("/");
  const pages = env.GITHUB_ACTIONS === "true" && owner && repository === owner + ".github.io"
    ? "https://" + repository : undefined;
  const host = env.SITE_ORIGIN || pages;
  const origin = host ? productionOrigin(host) : undefined;
  const basePath = normalizeBasePath(env.NEXT_PUBLIC_BASE_PATH);
  const flag = env.SEO_INDEXABLE ?? "false";
  if (flag !== "true" && flag !== "false") throw new TypeError("SEO_INDEXABLE must be true or false.");
  if (flag === "true" && !origin) throw new TypeError("Indexing requires SITE_ORIGIN.");
  return { origin, basePath, indexable: flag === "true" };
}

// Accept only a slug, never an arbitrary route, fragment or pre-prefixed path.
export function canonicalUrl(site: SiteConfig, slug?: string): string | undefined {
  if (slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    throw new TypeError("Invalid project slug");
  }
  if (!site.origin) return undefined;
  return site.origin + site.basePath + "/" + (slug ? "projects/" + slug + "/" : "");
}

export function imageUrl(site: SiteConfig, src: string): string | undefined {
  return site.origin && site.origin + resolveMediaPath(src, site.basePath, "image");
}
