import { createHash, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { lstat, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { collectMediaReferences } from "../lib/media/references.ts";
import { auditMedia } from "../scripts/audit-media.mts";

export class Problem extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const version = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const limit = 8 * 1024 * 1024;

export function createStore(root: string) {
  const file = join(root, "content/portfolio.json");
  const media = join(root, "public/media");
  const staged = new Map<string, Buffer>();
  let saving = false;

  async function load() {
    const bytes = await readFile(file);
    const result = validatePortfolioContent(JSON.parse(bytes.toString()));
    if (!result.success) throw new Problem(422, "Fix the local content file before opening the editor.");
    return { content: result.data, version: version(bytes), saved: (await stat(file)).mtime };
  }

  async function upload(bytes: Buffer, type: string) {
    if (!bytes.length || bytes.length > limit) throw new Problem(413, "Choose a file under 8 MB.");
    let src = randomUUID().toString();
    let dimensions = {};
    if (type === "application/pdf") {
      if (!bytes.subarray(0, 5).equals(Buffer.from("%PDF-")) || !bytes.subarray(-1024).includes("%%EOF"))
        throw new Problem(422, "Choose a PDF document.");
      src += ".pdf";
    } else {
      if (!["image/jpeg", "image/png", "image/webp"].includes(type))
        throw new Problem(415, "Choose a JPEG, PNG or WebP image.");
      try {
        const sharp: typeof import("sharp").default = createRequire(import.meta.url)("sharp");
        const image = sharp(bytes, { limitInputPixels: 25_000_000 });
        const meta = await image.metadata();
        if ("image/" + meta.format !== type || (meta.pages ?? 1) > 1) throw Error();
        const { data, info } = await image.rotate().webp({ quality: 92 }).toBuffer({ resolveWithObject: true });
        bytes = data;
        dimensions = { width: info.width, height: info.height };
        src += ".webp";
      } catch {
        throw new Problem(422, "Cannot decode this image. Use a still image under 25 megapixels.");
      }
    }
    const total = Array.from(staged.values()).reduce((n, b) => n + b.length, bytes.length);
    if (total > 48 * 1024 * 1024) throw new Problem(413, "Save or discard staged uploads first.");
    staged.set(src, bytes);
    return { src, ...dimensions };
  }

  async function save(input: unknown, expected: unknown) {
    const result = validatePortfolioContent(input);
    if (!result.success) throw new Problem(422, result.errors.map(e => e.path + " " + e.message).join("\n"));
    if (saving) throw new Problem(409, "Another save is in progress.");
    saving = true;
    const created: string[] = [];
    const temp = file + "." + randomUUID() + ".tmp";
    async function check() {
      if (version(await readFile(file)) !== expected)
        throw new Problem(409, "The file changed. Download your draft before reloading and merging changes.");
    }
    try {
      await check();
      if (!(await lstat(join(root, "public"))).isDirectory() || !(await lstat(media)).isDirectory() ||
          !(await lstat(join(root, "content"))).isDirectory() || !(await lstat(file)).isFile())
        throw new Problem(422, "Use regular files and directories.");
      const refs = new Set(collectMediaReferences(result.data).map(r => r.src));
      for (const [name, bytes] of staged) {
        if (!refs.has(name)) continue;
        const path = join(media, name);
        await writeFile(path, bytes, { flag: "wx" });
        created.push(path);
      }
      const report = await auditMedia(result.data, root);
      if (report.errors.length) throw new Problem(422, report.errors.map(e => e.path + " " + e.message).join("\n"));
      const bytes = Buffer.from(JSON.stringify(result.data, null, 2) + "\n");
      await writeFile(temp, bytes, { flag: "wx" });
      await check();
      await rename(temp, file);
      created.length = 0;
      staged.clear();
      return { version: version(bytes), saved: new Date() };
    } finally {
      await Promise.allSettled([...created, temp].map(p => unlink(p)));
      saving = false;
    }
  }
  return { load, upload, save, staged };
}
