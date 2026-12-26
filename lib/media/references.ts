import type { ImageAsset, PortfolioContent, ThemeImage } from "../content/types";

export interface MediaReference {
  readonly path: string;
  readonly src: string;
  readonly image?: ImageAsset;
}

// Include hidden items. Public files are exported independently of section visibility.
export function collectMediaReferences(content: PortfolioContent): MediaReference[] {
  const refs: MediaReference[] = [];
  function image(path: string, asset?: ImageAsset) {
    if (asset) refs.push({ path: path + ".src", src: asset.src, image: asset });
  }
  function variants(path: string, pair?: ThemeImage) {
    image(path + ".light", pair?.light);
    image(path + ".dark", pair?.dark);
  }

  image("portrait.photo", content.portrait?.photo);
  variants("portrait.sketch", content.portrait?.sketch);
  if (content.cv) refs.push({ path: "cv", src: content.cv });
  for (const [name, pair] of Object.entries(content.illustrations)) {
    variants("illustrations." + name, pair);
  }
  content.skills.forEach((group, i) => variants(`skills[${i}].illustration`, group.illustration));
  content.projects.forEach((project, i) => {
    const path = `projects[${i}]`;
    variants(path + ".sketch", project.sketch);
    image(path + ".screenshot", project.screenshot);
    project.gallery.forEach((asset, j) => image(`${path}.gallery[${j}]`, asset));
    image(path + ".seo.socialImage", project.seo?.socialImage);
  });
  content.certifications.forEach((item, i) => image(`certifications[${i}].preview`, item.preview));
  image("seo.socialImage", content.seo.socialImage);
  return refs;
}
