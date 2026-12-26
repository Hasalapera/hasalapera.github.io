import type { PortfolioContent, SeoContent } from "../content/types";
import { getProjectBySlug, getVisibleSocialLinks, isSectionVisible } from "../content/selectors.ts";
import { canonicalUrl, imageUrl, type SiteConfig } from "./urls.ts";

type Content = Readonly<PortfolioContent>;

function pageMetadata(site: SiteConfig, siteName: string, seo: SeoContent,
  fallbackTitle: string, fallbackDescription: string, slug?: string) {
  const title = seo.title ?? fallbackTitle;
  const description = seo.description ?? fallbackDescription;
  const canonical = canonicalUrl(site, slug);
  const asset = seo.socialImage;
  const url = asset && imageUrl(site, asset.src);
  const image = asset && url ? { url, alt: asset.alt, width: asset.width, height: asset.height } : undefined;

  return {
    title, description,
    robots: { index: site.indexable, follow: site.indexable },
    ...(canonical && { alternates: { canonical } }),
    openGraph: {
      type: "website" as const, title, description, siteName,
      ...(canonical && { url: canonical }),
      ...(image && { images: [image] }),
    },
    twitter: {
      title, description,
      ...(image
        ? { card: "summary_large_image" as const, images: [{ url: image.url, alt: image.alt }] }
        : { card: "summary" as const }),
    },
  };
}

export function homepageMetadata(content: Content, site: SiteConfig) {
  const home = isSectionVisible(content, "home");
  const title = home ? content.name + " | " + content.headline.join(" × ") : content.name;
  const about = isSectionVisible(content, "about") ? content.about : undefined;
  return pageMetadata(site, content.name, content.seo, title, about ?? title);
}

// For future route handlers and draft previews only. Visibility includes Work.
export function projectMetadata(content: Content, site: SiteConfig, slug: string) {
  const project = getProjectBySlug(content, slug);
  if (!project) return undefined;
  return pageMetadata(site, content.name, project.seo ?? {},
    project.title + " | " + content.name, project.summary, project.slug);
}

export function personData(content: Content, site: SiteConfig) {
  if (!isSectionVisible(content, "home")) return undefined;
  const url = canonicalUrl(site);
  const image = content.portrait && imageUrl(site, content.portrait.photo.src);
  const sameAs = [...new Set(getVisibleSocialLinks(content).map(link => link.url))];
  const description = isSectionVisible(content, "about") ? content.about : undefined;
  return {
    "@context": "https://schema.org", "@type": "Person", name: content.name,
    ...(description && { description }),
    ...(url && { url }),
    ...(image && { image }),
    ...(sameAs.length && { sameAs }),
  };
}

export function serializeJsonLd(data: NonNullable<ReturnType<typeof personData>>): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
