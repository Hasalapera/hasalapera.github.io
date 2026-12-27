import { smallerImages } from "../../lib/media/responsive";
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
  const variants = smallerImages(asset);
  const url = (path: string) => resolveMediaPath(path, process.env.NEXT_PUBLIC_BASE_PATH, "image");
  const props = {
    src: url(src),
    ...(variants.length > 0 && {
      srcSet: [...variants, asset].map(image => url(image.src) + " " + image.width + "w").join(", "),
      sizes: "(max-width: 850px) min(80vw, 46svh), (max-aspect-ratio: 1/1) min(80vw, 46svh), 40vw",
    }),
    width, height, alt, className,
    fetchPriority: eager ? "high" as const : undefined,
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
