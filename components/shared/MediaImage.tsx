import type { ImageAsset, ThemeImage } from "../../lib/content/types";
import { resolveMediaPath } from "../../lib/media/paths";
import { RecoverableImage } from "../interactive/RecoverableImage";
import s from "../../app/page.module.css";

interface MediaImageProps {
  readonly asset: ImageAsset;
  readonly className?: string;
  readonly eager?: boolean;
  readonly fallback?: string;
}

export function MediaImage({ asset, className, eager, fallback }: MediaImageProps) {
  const { src, width, height, alt } = asset;
  const props = {
    src: resolveMediaPath(src, process.env.NEXT_PUBLIC_BASE_PATH, "image"),
    width, height, alt, className,
    loading: eager ? "eager" as const : "lazy" as const,
  };
  return fallback
    ? <RecoverableImage key={src} {...props} fallback={fallback} />
    : <img {...props} />;
}

export function ThemeMediaImage({ asset, eager, ...props }: Omit<MediaImageProps, "asset"> & {
  readonly asset: ThemeImage;
}) {
  if (!asset.dark) return <MediaImage {...props} asset={asset.light} eager={eager} />;

  // CSS follows the pre-paint theme. Native lazy loading lets hidden variants wait.
  return (
    <>
      <MediaImage {...props} asset={asset.light} className={[props.className, s.day].join(" ")} />
      <MediaImage {...props} asset={asset.dark} className={[props.className, s.night].join(" ")} />
    </>
  );
}
