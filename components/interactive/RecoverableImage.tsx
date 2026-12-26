"use client";

import { useState } from "react";
import type { ImageAsset } from "../../lib/content/types";

interface RecoverableImageProps extends ImageAsset {
  readonly loading: "lazy" | "eager";
  readonly className?: string;
  readonly fallback: string;
}

export function RecoverableImage({ fallback, ...image }: RecoverableImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return (
      <span className={image.className} role={image.alt ? "img" : undefined} aria-label={image.alt || undefined}>
        {fallback}
      </span>
    );
  }

  return (
    <img
      {...image}
      onError={() => setFailed(true)}
      ref={node => {
        // The request may have failed before hydration.
        if (node?.complete && !node.naturalWidth) setFailed(true);
      }}
    />
  );
}
