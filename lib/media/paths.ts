export type MediaKind = "image" | "pdf";

const segment = /^[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i;
const formats = { image: /\.(?:png|jpe?g|webp|avif|gif|svg)$/i, pdf: /\.pdf$/i };

export function isMediaPath(path: unknown, kind: MediaKind): path is string {
  return typeof path === "string" && path.split("/").every(part => segment.test(part)) &&
    formats[kind].test(path);
}

export function normalizeBasePath(basePath = ""): string {
  const mount = basePath.replace(/\/$/, "");
  if (mount && (!mount.startsWith("/") || !mount.slice(1).split("/").every(p => segment.test(p)))) {
    throw new TypeError("Invalid hosting base path");
  }
  return mount;
}

/** Accept a portable file name and root or slash-prefixed mount. Never decode input. */
export function resolveMediaPath(path: string, basePath = "", kind?: MediaKind): string {
  if (!(kind ? isMediaPath(path, kind) : isMediaPath(path, "image") || isMediaPath(path, "pdf"))) {
    throw new TypeError("Invalid relative media path");
  }
  return normalizeBasePath(basePath) + "/media/" + path;
}
