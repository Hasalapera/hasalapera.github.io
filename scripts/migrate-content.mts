import { createHash, randomUUID } from "node:crypto";
import {
  chmodSync, closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync,
  readFileSync, renameSync, unlinkSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { migratePortfolioContent, type MigrationOptions } from "../lib/content/migrate.mts";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import type { PortfolioContent } from "../lib/content/types.ts";

const source = "content/portfolio.json";
export const digest = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");

function parse(bytes: Buffer): unknown {
  const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  let keys = 0;
  let value: unknown;
  try {
    value = JSON.parse(text, function (_key, child: unknown) {
      if (child && typeof child === "object" && !Array.isArray(child)) keys += Object.keys(child).length;
      return child;
    });
  } catch {
    throw Error("$ INVALID_JSON: Malformed JSON. Source preserved.");
  }
  // JSON.parse keeps only the last occurrence of a key. Count key tokens before trusting it.
  const tokens = text.match(/"(?:[^"\\]|\\.)*"\s*:/g);
  if (keys !== (tokens?.length ?? 0)) throw Error("$ DUPLICATE_KEY: Review duplicate JSON properties.");
  return value;
}

function validCopy(bytes: Buffer, expected: PortfolioContent) {
  const check = validatePortfolioContent(parse(bytes));
  if (!check.success) throw Error(JSON.stringify(check.errors));
  if (!isDeepStrictEqual(check.data, expected)) throw Error("Serialized content changed.");
}

function backup(root: string, original: Buffer): string {
  let directory = root;
  for (const part of ["backups", "content"]) {
    directory = join(directory, part);
    if (!existsSync(directory)) mkdirSync(directory, { mode: 0o700 });
    if (!lstatSync(directory).isDirectory()) throw Error("Expected a private backup directory.");
  }
  let target = join(directory, "portfolio.legacy-v0.json");
  if (existsSync(target)) target = join(directory, "portfolio.legacy-v0-" + randomUUID() + ".json");
  writeFileSync(target, original, { flag: "wx", mode: 0o600, flush: true });
  if (digest(readFileSync(target)) !== digest(original)) throw Error("Backup verification failed.");
  return target;
}

function originalFile(path: string, expected: string) {
  if (!lstatSync(path).isFile()) throw Error("Expected a regular file.");
  const bytes = readFileSync(path);
  if (digest(bytes) !== expected) throw Error("File changed. Refusing replacement of " + path);
  return bytes;
}

// The temporary file lives on the destination filesystem. Only remove our own file.
function replace(path: string, expected: string, bytes: Buffer, verify: (copy: Buffer) => void) {
  const temp = path + "." + randomUUID() + ".tmp";
  const mode = lstatSync(path).mode & 0o777;
  const fd = openSync(temp, "wx", 0o600);
  let moved = false;
  try {
    try {
      writeFileSync(fd, bytes);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
    verify(originalFile(temp, digest(bytes)));
    chmodSync(temp, mode);
    originalFile(path, expected);
    renameSync(temp, path);
    moved = true;
    verify(originalFile(path, digest(bytes)));
  } finally {
    if (!moved && existsSync(temp)) unlinkSync(temp);
  }
}

function audit(input: unknown, data: PortfolioContent) {
  // Project the proposed values back onto the original fields, independent of the converter.
  const label = (id: string) => data.sections.find(item => item.id === id)?.navigationLabel;
  const colors = (mode: "light" | "dark") => {
    const { background, text, accent } = data.theme[mode];
    return [background, text, accent];
  };
  const p = data.portrait;
  if (!input || typeof input !== "object" || !("journey" in input) || !Array.isArray(input.journey) ||
      !("portrait" in input) || !input.portrait || typeof input.portrait !== "object" || !("alt" in input.portrait)) {
    throw Error("No legacy values to audit.");
  }
  const oldJourney: unknown[] = input.journey;
  const journey = data.journey.map((entry, i) => {
    const old = oldJourney[i];
    if (!old || typeof old !== "object" || !("dates" in old) || typeof old.dates !== "string") {
      throw Error("Missing date source at journey[" + i + "].dates");
    }
    const parts = old.dates.match(/\d{4}(?:-\d{2}){0,2}/g) ?? [];
    if (parts[0] !== entry.startDate || parts[1] !== entry.endDate ||
        (old.dates && /present|ongoing|current|now/i.test(old.dates) !== entry.current)) {
      throw Error("Date mismatch at journey[" + i + "].dates");
    }
    return { title: entry.title, place: entry.place, description: entry.description ?? "",
      type: data.labels[entry.type], dates: old.dates };
  });
  const { work, cv, theme, slider, hint } = data.labels;
  const reconstructed = {
    name: data.name, initials: data.initials, headline: data.headline, roles: data.roles,
    interests: data.interests, about: data.about ?? "", status: data.status ?? "",
    email: data.email ?? "", cv: data.cv ?? "", journey, projects: data.projects,
    portrait: { photo: p?.photo.src ?? "", sketch: p?.sketch.light.src ?? "",
      darkSketch: p?.sketch.dark?.src ?? "", alt: p?.photo.alt ?? (input.portrait.alt ? data.name : "") },
    labels: { home: label("home"), about: label("about"), journey: label("journey"),
      contact: label("contact"), work, cv, theme, slider, hint },
    theme: { light: colors("light"), dark: colors("dark") },
  };
  if (!isDeepStrictEqual(input, reconstructed)) throw Error("Legacy field preservation failed.");
  return {
    added: Object.keys(data).filter(key => !Object.hasOwn(input, key)),
    transformed: ["labels → sections and actions", "theme tuples → named colors", "journey type and dates", "portrait"],
    counts: { roles: data.roles.length, interests: data.interests.length, journey: journey.length,
      projects: data.projects.length, skillGroups: data.skills.length,
      skills: data.skills.reduce((n, group) => n + group.skills.length, 0),
      certifications: data.certifications.length, socialLinks: data.socialLinks.length },
    ids: data.journey.map(item => item.id),
    sections: data.sections.map(item => ({ id: item.id, visible: item.visible, showInNavigation: item.showInNavigation })),
    defaults: { mode: data.theme.defaultMode, animations: data.animations, footer: data.footer,
      light: [data.theme.light.border, data.theme.light.mutedText, data.theme.light.surface],
      dark: [data.theme.dark.border, data.theme.dark.mutedText, data.theme.dark.surface],
      newLabels: Object.fromEntries(Object.entries(data.labels).filter(([key]) => !Object.hasOwn(reconstructed.labels, key))) },
    preservation: "All legacy fields accounted for",
  };
}

export function prepare(root: string, options: MigrationOptions = {}) {
  const path = join(root, source);
  const original = readFileSync(path);
  const before = digest(original);
  const input = parse(original);
  const result = migratePortfolioContent(input, options);
  if (!result.success) throw Error(JSON.stringify(result.errors));
  const { data, migrated, warnings } = result;
  const output = migrated ? Buffer.from(JSON.stringify(data, null, 2) + "\n") : original;
  validCopy(output, data);
  const after = digest(output);
  const report = { before, after, migrated, validation: "passed", warnings,
    ...(migrated && audit(input, data)) };
  function commit() {
    originalFile(path, before);
    if (!migrated) return;
    const saved = backup(root, original);
    try {
      replace(path, before, output, bytes => {
        validCopy(bytes, data);
        originalFile(saved, before);
      });
    } catch (error) {
      // Restore only our own verified bytes, never a subsequent editor's changes.
      if (digest(readFileSync(path)) === after) {
        replace(path, after, originalFile(saved, before), () => {});
      }
      throw error;
    }
    return saved;
  }
  return { report, commit };
}

// Recovery manifest rows use SHA-256 before, SHA-256 after, then a fixed relative path.
// Preflight every file before starting. Re-running can finish an interrupted recovery.
export function rollback(root: string) {
  const dir = join(root, "backups/step-3.3");
  const allowed = new Set([source, "app/page.tsx", "app/layout.tsx", "README.md", "tests/content-validation.test.mts"]);
  const rows = readFileSync(join(dir, "recovery.txt"), "utf8").trim().split("\n");
  const files = rows.map(row => {
    const [before, after, file] = row.split(" ");
    if (!allowed.delete(file)) throw Error("Unexpected recovery file.");
    const backupPath = file === source ? join(root, "backups/content/portfolio.legacy-v0.json") : join(dir, file);
    const bytes = originalFile(backupPath, before);
    const path = join(root, file);
    const done = digest(readFileSync(path)) === before;
    if (!done) originalFile(path, after);
    return { path, bytes, done, after };
  });
  if (allowed.size) throw Error("Incomplete recovery manifest.");
  for (const { path, bytes, done, after } of files) {
    if (!done) replace(path, after, bytes, () => {});
  }
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  try {
    if (args.length === 1 && args[0] === "--rollback") {
      rollback(process.cwd());
      console.log("Verified legacy content and application restored.");
    } else {
      const [mode, current] = args;
      if (!["--dry-run", "--write"].includes(mode) || args.length > 2 ||
          (current !== undefined && !/^--current-journey=\d+$/.test(current))) {
        throw Error("Use --dry-run or --write, optionally with --current-journey=INDEX, or --rollback.");
      }
      const options = current ? { currentByIndex: new Map([[Number(current.split("=")[1]), true]]) } : {};
      const plan = prepare(process.cwd(), options);
      if (process.env.EXPECTED_CONTENT_SHA256 && process.env.EXPECTED_CONTENT_SHA256 !== plan.report.before) {
        throw Error("Source differs from the reviewed dry run.");
      }
      console.log(JSON.stringify(plan.report, null, 2));
      if (mode === "--write") {
        const saved = plan.commit();
        console.log(saved ? "Verified write. Backup: " + saved : "Already valid. No write or backup.");
      }
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Migration failed.");
    process.exitCode = 1;
  }
}
