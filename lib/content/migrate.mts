import type {
  ImageAsset, JourneyEntry, LegacyPortfolioInput, PortfolioContent, Portrait,
  SectionConfig, SectionId, ThemeColors,
} from "./types.ts";
import { validatePortfolioContent, type ValidationError } from "./validate.ts";

export interface MigrationError {
  readonly path: string;
  readonly code: ValidationError["code"] | "AMBIGUOUS_DATE" | "MISSING_MEDIA" | "UNMAPPED_CONTENT";
  readonly message: string;
}

export interface MigrationWarning {
  readonly path: string;
  readonly code: "OMITTED_EMPTY" | "REDUNDANT_ALT" | "CONFIRMED_CURRENT";
  readonly message: string;
}

export type MigrationResult =
  | { readonly success: false; readonly errors: readonly MigrationError[] }
  | {
      readonly success: true;
      readonly data: PortfolioContent;
      readonly migrated: boolean;
      readonly warnings: readonly MigrationWarning[];
    };

export interface MigrationOptions {
  // A blank date alone cannot tell us whether an entry is ongoing.
  readonly currentByIndex?: ReadonlyMap<number, boolean>;
  readonly dimensions?: ReadonlyMap<string, Pick<ImageAsset, "width" | "height">>;
}

type RecordValue = Record<string, unknown>;

function record(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

// Check only the original wire format here. The v1 validator owns value policies.
function legacy(input: unknown, errors: MigrationError[]): input is LegacyPortfolioInput {
  function issue(path: string, message: string, code: MigrationError["code"] = "INVALID_TYPE") {
    errors.push({ path, code, message });
  }
  function fields(value: unknown, path: string, strings: string[], nested: string[] = []): value is RecordValue {
    if (!record(value)) {
      issue(path || "$", "Expected a legacy object.");
      return false;
    }
    const prefix = path ? path + "." : "";
    const keys = [...strings, ...nested];
    for (const key of Object.getOwnPropertyNames(value)) {
      if (!keys.includes(key)) issue(prefix + key, "No legacy mapping. Review before migration.", "UNKNOWN_FIELD");
    }
    for (const key of keys) {
      if (!Object.hasOwn(value, key)) issue(prefix + key, "Missing legacy field.", "REQUIRED_FIELD");
      else if (strings.includes(key) && typeof value[key] !== "string") issue(prefix + key, "Expected text.");
    }
    return true;
  }
  function list(value: unknown, path: string, length?: number): value is unknown[] {
    if (!Array.isArray(value)) {
      issue(path, "Expected a legacy list.");
      return false;
    }
    if (length !== undefined && value.length !== length) {
      issue(path, "Expected " + length + " legacy items.", "INVALID_VALUE");
    }
    if (Object.keys(value).length !== value.length || Object.keys(value).some((k, i) => String(i) !== k)) {
      issue(path, "Expected a dense JSON array.");
      return false;
    }
    return true;
  }
  function texts(value: unknown, path: string, length?: number) {
    if (list(value, path, length)) value.forEach((item, i) => {
      if (typeof item !== "string") issue(path + "[" + i + "]", "Expected text.");
    });
  }

  if (!fields(input, "", ["name", "initials", "status", "about", "cv", "email"],
    ["headline", "roles", "interests", "portrait", "journey", "projects", "labels", "theme"])) return false;
  texts(input.headline, "headline", 2);
  texts(input.roles, "roles");
  texts(input.interests, "interests");
  fields(input.portrait, "portrait", ["photo", "sketch", "darkSketch", "alt"]);
  fields(input.labels, "labels", ["home", "about", "journey", "work", "cv", "contact", "theme", "slider", "hint"]);
  if (fields(input.theme, "theme", [], ["light", "dark"])) {
    texts(input.theme.light, "theme.light", 3);
    texts(input.theme.dark, "theme.dark", 3);
  }
  // LegacyPortfolioInput defines an empty tuple. Never discard unrecognized projects.
  list(input.projects, "projects", 0);
  if (list(input.journey, "journey")) input.journey.forEach((entry, i) => {
    const path = "journey[" + i + "]";
    if (fields(entry, path, ["type", "title", "place", "dates", "description"]) &&
        entry.type !== "Education" && entry.type !== "Experience") {
      issue(path + ".type", "Expected Education or Experience.", "INVALID_VALUE");
    }
  });
  return errors.length === 0;
}

function migratePortrait(
  source: LegacyPortfolioInput, options: MigrationOptions,
  errors: MigrationError[], warnings: MigrationWarning[],
): Portrait | undefined {
  const { photo, sketch, darkSketch, alt } = source.portrait;
  for (const key of ["photo", "sketch", "darkSketch"] as const) {
    if (source.portrait[key] === "") warnings.push(empty("portrait." + key));
  }
  if (!photo && !sketch && !darkSketch) {
    if (alt && alt !== source.name) {
      errors.push({ path: "portrait.alt", code: "UNMAPPED_CONTENT", message: "Distinct alt text has no image." });
    } else if (alt) {
      warnings.push({ path: "portrait.alt", code: "REDUNDANT_ALT", message: "Identical to name. No portrait supplied." });
    } else warnings.push(empty("portrait.alt"));
    return;
  }
  function asset(src: string, key: string, alt: string): ImageAsset | undefined {
    const size = options.dimensions?.get(src);
    if (!src || !size) {
      errors.push({ path: "portrait." + key, code: "MISSING_MEDIA", message: "Provide an image and verified dimensions." });
      return;
    }
    return { src, alt, width: size.width, height: size.height };
  }
  const original = asset(photo, "photo", alt);
  const light = asset(sketch, "sketch", "");
  const dark = darkSketch ? asset(darkSketch, "darkSketch", "") : undefined;
  if (original && light) return { photo: original, sketch: { light, ...(dark && { dark }) } };
}

function empty(path: string): MigrationWarning {
  return { path, code: "OMITTED_EMPTY", message: "Empty legacy value omitted." };
}

function dates(value: string, index: number, options: MigrationOptions,
  errors: MigrationError[], warnings: MigrationWarning[]): Pick<JourneyEntry, "startDate" | "endDate" | "current"> {
  const path = "journey[" + index + "].dates";
  if (value === "") {
    warnings.push(empty(path));
    const current = options.currentByIndex?.get(index);
    if (current !== undefined) {
      warnings.push({ path, code: "CONFIRMED_CURRENT", message: "Used explicit ongoing status. No dates added." });
      return { current };
    }
  }
  const marker = /^(present|current|ongoing|now)$/i;
  if (marker.test(value)) return { current: true };
  const parts = value.split(/\s+[-–—]\s+|\s+to\s+|[–—]/i);
  const [startDate, endDate] = parts;
  const date = /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/;
  if (parts.length <= 2 && date.test(startDate)) {
    if (endDate === undefined) return { startDate, current: false };
    if (marker.test(endDate)) return { startDate, current: true };
    if (date.test(endDate)) return { startDate, endDate, current: false };
  }
  errors.push({ path, code: "AMBIGUOUS_DATE", message: "Confirm the date range or supply status for a blank date." });
  return { current: false }; // A failed conversion is never returned as content.
}

function section(id: SectionId, title: string, visible: boolean): SectionConfig {
  return { id, title, navigationLabel: title, visible, showInNavigation: true };
}

function palette([background, text, accent]: LegacyPortfolioInput["theme"]["light"],
  extra: Pick<ThemeColors, "border" | "mutedText" | "surface">): ThemeColors {
  return { background, text, accent, ...extra };
}

export function migratePortfolioContent(input: unknown, options: MigrationOptions = {}): MigrationResult {
  if (record(input) && Object.hasOwn(input, "schemaVersion")) {
    if (input.schemaVersion !== 1) return { success: false, errors: [{
      path: "schemaVersion", code: "INVALID_SCHEMA_VERSION", message: "Unsupported version. No downgrade allowed.",
    }] };
    const result = validatePortfolioContent(input);
    return result.success ? { ...result, migrated: false, warnings: [] } : result;
  }

  const errors: MigrationError[] = [];
  const warnings: MigrationWarning[] = [];
  if (!legacy(input, errors)) return { success: false, errors };
  const { name, initials, headline, roles, interests, about, status, email, cv, theme } = input;
  const { home, journey: journeyTitle, about: aboutTitle, contact, ...actions } = input.labels;
  const portrait = migratePortrait(input, options, errors, warnings);
  for (const key of ["about", "status", "email", "cv"] as const) {
    if (input[key] === "") warnings.push(empty(key));
  }

  // v0 has no IDs. Separate prefixes and monotonically increasing counters are disjoint.
  const counts = { education: 0, experience: 0 };
  const journey = input.journey.map((entry, index): JourneyEntry => {
    const type = entry.type === "Education" ? "education" : "experience";
    const id = type + "-" + String(++counts[type]).padStart(2, "0");
    if (entry.description === "") warnings.push(empty("journey[" + index + "].description"));
    return {
      id, type, visible: true, title: entry.title, place: entry.place,
      ...dates(entry.dates, index, options, errors, warnings),
      ...(entry.description && { description: entry.description }),
    };
  });
  if (errors.length) return { success: false, errors };

  const data: PortfolioContent = {
    schemaVersion: 1, name, initials, headline: [...headline], roles: [...roles],
    ...(status && { status }), ...(portrait && { portrait }), ...(about && { about }),
    interests: [...interests],
    sections: [
      section("home", home, true), section("work", "Work", false),
      section("about", aboutTitle, !!about), section("skills", "Skills", false),
      section("journey", journeyTitle, journey.length > 0),
      section("certifications", "Certifications", false), section("contact", contact, !!email),
    ],
    skills: [], projects: [...input.projects], journey, certifications: [],
    ...(email && { email }), ...(cv && { cv }), socialLinks: [],
    labels: {
      ...actions, skillExample: "Example", allProjects: "All projects", projectOverview: "Project overview",
      role: "Role", technologies: "Technologies", problem: "Problem", solution: "Solution",
      sketch: "Sketch", final: "Final", projectSlider: "Compare sketch and screenshot",
      repository: "Repository", liveDemo: "Live demo", previous: "Previous", next: "Next",
      all: "All", education: "Education", experience: "Experience", present: "Present",
      viewCertificate: "View certificate", verifyCertificate: "Verify certificate",
      email: "Email", copyEmail: "Copy email", copied: "Copied", copyFailed: "Copy failed", backToTop: "Back to top",
    },
    illustrations: {},
    theme: {
      defaultMode: "system",
      light: palette(theme.light, { border: "#767676", mutedText: "#505050", surface: "#F5F5F5" }),
      dark: palette(theme.dark, { border: "#888888", mutedText: "#BDBDBD", surface: "#1C1C1C" }),
    },
    animations: { enabled: true, durationMs: 400, hoverEffects: true, scrollReveal: true, heroTransition: true },
    seo: {}, footer: { visible: false, showName: false, showBackToTop: false },
  };
  const result = validatePortfolioContent(data);
  return result.success ? { ...result, migrated: true, warnings } : result;
}
