import type { ImageAsset } from "../content/types";

// Only this source has approved, matching smaller files. Other uploads keep their own URL.
export function smallerImages(asset: ImageAsset): ImageAsset[] {
  if (asset.src !== "portraits/hasala-studio.webp" || asset.width !== 1440 || asset.height !== 1440) return [];
  return [480, 800].map(width => ({
    ...asset, width, height: width, src: asset.src.replace(/\.webp$/, "-" + width + ".webp"),
  }));
}
