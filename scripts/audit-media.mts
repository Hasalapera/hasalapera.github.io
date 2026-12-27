import { smallerImages } from "../lib/media/responsive.ts";
import { constants } from "node:fs";
import { lstat, open, readFile, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { collectMediaReferences } from "../lib/media/references.ts";

interface Issue {
  path: string;
  code: string;
  message: string;
}

type Dimensions = { width: number; height: number };
type MetadataReader = (input: Buffer) => { metadata(): Promise<Dimensions & {
  autoOrient?: Dimensions;
  pageHeight?: number;
}> };

// Use Next's optional local Sharp installation when available. Never parse SVG here.
function metadataReader(): MetadataReader | undefined {
  try {
    return createRequire(import.meta.url)("sharp");
  } catch {
    return undefined;
  }
}

export async function auditMedia(input: unknown, projectRoot: string) {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const files = new Set<string>();
  const uses = new Map<string, string[]>();
  const result = validatePortfolioContent(input);
  const refs = result.success ? collectMediaReferences(result.data) : [];
  for (const { path, image } of refs.slice()) {
    if (!image) continue;
    for (const variant of smallerImages(image)) {
      refs.push({ path: path + " (" + variant.width + "w)", src: variant.src, image: variant });
    }
  }
  if (!result.success) errors.push(...result.errors);

  // Walk only real directories, starting at a trusted checkout. Never use a
  // content string for a filesystem lookup until it matches the exact inventory.
  const publicDir = resolve(projectRoot, "public");
  const root = join(publicDir, "media");
  async function scan(dir: string, prefix: string) {
    for (const name of (await readdir(dir)).sort()) {
      const src = prefix + name;
      const file = join(dir, name);
      const stat = await lstat(file);
      if (stat.isDirectory()) await scan(file, src + "/");
      else if (!stat.isFile()) {
        errors.push({ path: src, code: "UNSAFE_ENTRY", message: "Remove symlinks and special files from media." });
      } else if (src !== ".gitkeep") files.add(src);
    }
  }
  try {
    if (!(await lstat(publicDir)).isDirectory() || !(await lstat(root)).isDirectory()) {
      errors.push({ path: "public/media", code: "UNSAFE_ROOT", message: "Use real public and media directories." });
    } else await scan(root, "");
  } catch {
    errors.push({ path: "public/media", code: "SCAN_FAILED", message: "Check directory existence and permissions." });
  }

  const sharp = metadataReader();
  const sizes = new Map<string, Dimensions>();
  for (const { path, src, image } of refs) {
    const paths = uses.get(src) ?? [];
    paths.push(path);
    uses.set(src, paths);
    if (!files.has(src)) {
      errors.push({ path, code: "MISSING_FILE", message: "Expected regular file public/media/" + src });
      continue;
    }
    if (!image) continue;
    if (!sharp || /\.svg$/i.test(src)) {
      warnings.push({ path, code: "UNCHECKED_SIZE", message: "Verify dimensions manually for " + src });
      continue;
    }
    try {
      let size = sizes.get(src);
      if (!size) {
        const handle = await open(join(root, src), constants.O_RDONLY | constants.O_NOFOLLOW);
        try {
          const meta = await sharp(await handle.readFile()).metadata();
          size = meta.pageHeight ? { width: meta.width, height: meta.pageHeight } : meta.autoOrient ?? meta;
          sizes.set(src, size);
        } finally {
          await handle.close();
        }
      }
      if (size.width !== image.width || size.height !== image.height) {
        errors.push({ path, code: "SIZE_MISMATCH",
          message: `${src} is ${size.width}x${size.height}, declared ${image.width}x${image.height}.` });
      }
    } catch {
      errors.push({ path, code: "UNREADABLE_IMAGE", message: "Check image data and permissions for " + src });
    }
  }
  return {
    references: refs.length, files: files.size, measuredImages: sizes.size,
    duplicates: [...uses].filter(([, paths]) => paths.length > 1).map(([src, paths]) => ({ src, paths })),
    unused: result.success ? [...files].filter(src => !uses.has(src)) : [],
    warnings, errors,
  };
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, "..");
  try {
    const input: unknown = JSON.parse(await readFile(join(root, "content/portfolio.json"), "utf8"));
    const report = await auditMedia(input, root);
    console.log(JSON.stringify(report, null, 2));
    if (report.errors.length) process.exitCode = 1;
  } catch {
    console.error("Media audit failed. Check content/portfolio.json and local file access.");
    process.exitCode = 1;
  }
}
