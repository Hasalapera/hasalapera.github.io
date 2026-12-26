import { isMediaPath } from "../media/paths.ts";
import type {
  AnimationSettings, Certification, FooterContent, ImageAsset, JourneyEntry,
  PortfolioContent, PortfolioIllustrations, PortfolioLabels, Portrait, Project,
  SectionConfig, SeoContent, Skill, SkillGroup, SocialLink, ThemeColors,
  ThemeConfig, ThemeImage,
} from "./types";

export type ValidationErrorCode =
  | "REQUIRED_FIELD" | "UNKNOWN_FIELD" | "INVALID_TYPE" | "INVALID_VALUE"
  | "INVALID_SCHEMA_VERSION" | "INVALID_SECTION" | "INVALID_ID" | "DUPLICATE_ID"
  | "INVALID_SLUG" | "DUPLICATE_SLUG" | "INVALID_URL" | "INVALID_EMAIL"
  | "INVALID_COLOR" | "INVALID_PATH" | "INVALID_NUMBER" | "INVALID_DATE";

export interface ValidationError {
  readonly path: string;
  readonly code: ValidationErrorCode;
  readonly message: string;
}

export type ValidationResult<T> =
  | { readonly success: true; readonly data: T }
  | { readonly success: false; readonly errors: readonly ValidationError[] };

type Check<T> = (value: unknown, path: string, errors: ValidationError[]) => value is T;

// Require a rule even for optional fields. Only an absent key skips its rule.
type Fields<T> = {
  [K in keyof T]-?: undefined extends T[K]
    ? { optional: Check<Exclude<T[K], undefined>> }
    : Check<T[K]>;
};

function fail(
  errors: ValidationError[], path: string, code: ValidationErrorCode, message: string,
): false {
  errors.push({ path, code, message });
  return false;
}

function fieldPath(parent: string, key: string): string {
  if (!/^[A-Za-z_]\w*$/.test(key)) return parent + "[" + JSON.stringify(key) + "]";
  return parent === "$" ? key : parent + "." + key;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function objectOf<T extends object>(
  fields: Fields<T>,
  refine?: (record: Record<string, unknown>, path: string, errors: ValidationError[]) => void,
): Check<T> {
  const rules: Record<string, Check<unknown> | { optional: Check<unknown> }> = fields;
  const entries = Object.entries(rules);
  return (value, path, errors): value is T => {
    if (!isRecord(value)) return fail(errors, path, "INVALID_TYPE", "Expected an object.");
    const start = errors.length;
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) {
      return fail(errors, path, "INVALID_TYPE", "Expected a plain data object.");
    }
    for (const [key, rule] of entries) {
      const child = fieldPath(path, key);
      if (!Object.hasOwn(value, key)) {
        if (typeof rule === "function") {
          fail(errors, child, "REQUIRED_FIELD", "This field is required.");
        }
        continue;
      }
      const check = typeof rule === "function" ? rule : rule.optional;
      check(value[key], child, errors);
    }
    for (const key of Object.getOwnPropertyNames(value)) {
      if (!Object.hasOwn(rules, key)) {
        fail(errors, fieldPath(path, key), "UNKNOWN_FIELD", "Remove this unsupported field.");
      }
    }
    refine?.(value, path, errors);
    return errors.length === start;
  };
}

function arrayOf<T>(
  item: Check<T>, unique: readonly ("id" | "slug")[] = [],
): Check<readonly T[]> {
  return (value, path, errors): value is readonly T[] => {
    if (!Array.isArray(value)) return fail(errors, path, "INVALID_TYPE", "Expected an array.");
    const start = errors.length;
    const seen = unique.map(key => ({ key, values: new Set<string>() }));
    // Own array indices come first, in order. A sparse array can have a huge length.
    let next = 0;
    for (const index of Object.getOwnPropertyNames(value)) {
      if (index === "length") continue;
      const position = Number(index);
      if (!/^(0|[1-9]\d*)$/.test(index) || position >= value.length) {
        fail(errors, fieldPath(path, index), "UNKNOWN_FIELD", "Only array items are allowed.");
        continue;
      }
      if (position !== next) {
        fail(errors, path + "[" + next + "]", "REQUIRED_FIELD", "Missing array item.");
      }
      next = position + 1;
      const child = path + "[" + index + "]";
      const entry: unknown = value[position];
      item(entry, child, errors);
      if (!isRecord(entry)) continue;
      for (const { key, values } of seen) {
        const token = entry[key];
        if (!Object.hasOwn(entry, key) || typeof token !== "string" || !/\S/.test(token)) continue;
        if (values.has(token)) {
          const code = key === "id" ? "DUPLICATE_ID" : "DUPLICATE_SLUG";
          fail(errors, fieldPath(child, key), code, "Use a unique " + key + " in this list.");
        }
        values.add(token);
      }
    }
    if (next < value.length) {
      fail(errors, path + "[" + next + "]", "REQUIRED_FIELD", "Missing array item.");
    }
    return errors.length === start;
  };
}

function stringRule(
  valid: (text: string) => boolean, code: ValidationErrorCode, message: string,
): Check<string> {
  return (value, path, errors): value is string => {
    if (typeof value !== "string") return fail(errors, path, "INVALID_TYPE", "Expected text.");
    return valid(value) || fail(errors, path, code, message);
  };
}

function oneOf<const T extends readonly string[]>(
  choices: T, code: ValidationErrorCode = "INVALID_VALUE",
): Check<T[number]> {
  return (value, path, errors): value is T[number] =>
    choices.some(choice => choice === value) ||
    fail(errors, path, code, "Choose one of " + choices.join(", ") + ".");
}

const version: Check<1> = (value, path, errors): value is 1 =>
  value === 1 || fail(errors, path, "INVALID_SCHEMA_VERSION", "Expected schema version 1 as a number.");
const flag: Check<boolean> = (value, path, errors): value is boolean =>
  typeof value === "boolean" || fail(errors, path, "INVALID_TYPE", "Expected true or false.");
const dimension: Check<number> = (value, path, errors): value is number =>
  (typeof value === "number" && Number.isInteger(value) && value > 0) ||
  fail(errors, path, "INVALID_NUMBER", "Expected a positive integer in pixels.");
const duration: Check<number> = (value, path, errors): value is number =>
  (typeof value === "number" && Number.isFinite(value) && value >= 0) ||
  fail(errors, path, "INVALID_NUMBER", "Duration must be a finite non-negative number.");

const text = stringRule(s => /\S/.test(s), "INVALID_VALUE", "Enter non-blank text.");
const texts = arrayOf(text);
type Headline = PortfolioContent["headline"];
const headline: Check<Headline> = (value, path, errors): value is Headline => {
  if (!texts(value, path, errors)) return false;
  return value.length === 2 || fail(errors, path, "INVALID_VALUE", "Provide two headline parts.");
};
const id = stringRule(
  s => /^[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*$/.test(s),
  "INVALID_ID", "Use letters and digits with single hyphens or underscores between parts.",
);
const slug = stringRule(
  s => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(s),
  "INVALID_SLUG", "Use lowercase letters and digits with single hyphens between words.",
);
const color = stringRule(
  s => /^#[0-9a-f]{6}$/i.test(s), "INVALID_COLOR", "Expected a six-digit hex color starting with #.",
);

const unsafeCharacters = /[\s\u0000-\u001f\u007f-\u009f\\]/;
const url = stringRule(s => {
  if (unsafeCharacters.test(s) || !/^https?:\/\/[^/?#]/i.test(s)) return false;
  try {
    const parsed = new URL(s);
    return !!parsed.hostname && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}, "INVALID_URL", "Enter an absolute HTTP or HTTPS URL without credentials.");

const email = stringRule(s => {
  if (unsafeCharacters.test(s)) return false;
  const [local, domain, extra] = s.split("@");
  if (!local || !domain || extra !== undefined) return false;
  const parts = domain.split(".");
  return local.split(".").every(part => /^[a-z0-9_+%'-]+$/i.test(part)) &&
    parts.length >= 2 && parts.every(part => /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(part));
}, "INVALID_EMAIL", "Enter an email address with a name and a full domain.");

// These are relative file names, never URLs. Reject encoded paths before any decoding.
const imagePath = stringRule(s => isMediaPath(s, "image"), "INVALID_PATH",
  "Use a relative image path under public/media with a supported image extension.");
const cv = stringRule(s => isMediaPath(s, "pdf"), "INVALID_PATH",
  "Use a relative PDF path under public/media.");

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(value)) return false;
  const [year, month = 1, day = 1] = value.split("-").map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= days[month - 1];
}

const date = stringRule(isDate, "INVALID_DATE", "Use a real date in YYYY, YYYY-MM or YYYY-MM-DD format.");

function dateOrder(first: string, last: string) {
  return (record: Record<string, unknown>, path: string, errors: ValidationError[]) => {
    const start = record[first];
    const end = record[last];
    if (!isDate(start) || !isDate(end)) return;
    // Compare only shared precision. A year alone says nothing about the month.
    const length = Math.min(start.length, end.length);
    if (end.slice(0, length) < start.slice(0, length)) {
      fail(errors, fieldPath(path, last), "INVALID_DATE", "This date cannot precede " + first + ".");
    }
  };
}

const imageFields = { src: imagePath, width: dimension, height: dimension };
const image = objectOf<ImageAsset>({ ...imageFields, alt: text });
const illustration = objectOf<ImageAsset>({
  ...imageFields,
  alt: stringRule(s => s === "" || /\S/.test(s), "INVALID_VALUE",
    "Describe the illustration or use empty text for decoration."),
});
const themedImage = objectOf<ThemeImage>({ light: image, dark: { optional: image } });
const artwork = objectOf<ThemeImage>({ light: illustration, dark: { optional: illustration } });
const portrait = objectOf<Portrait>({ photo: image, sketch: artwork });
const illustrations = objectOf<PortfolioIllustrations>({
  desk: { optional: artwork }, bridge: { optional: artwork }, envelope: { optional: artwork },
});
const seo = objectOf<SeoContent>({
  title: { optional: text }, description: { optional: text }, socialImage: { optional: image },
});

const section = objectOf<SectionConfig>({
  id: oneOf(["home", "work", "about", "skills", "journey", "certifications", "contact"], "INVALID_SECTION"),
  visible: flag, title: text, navigationLabel: text, showInNavigation: flag,
});
const item = { id, visible: flag };
const skill = objectOf<Skill>({ ...item, name: text, example: text });
const group = objectOf<SkillGroup>({
  ...item, title: text, illustration: { optional: artwork }, skills: arrayOf(skill, ["id"]),
});
const project = objectOf<Project>({
  ...item, slug, title: text, summary: text, description: text, role: text,
  technologies: texts, problem: text, solution: text, featured: flag,
  sketch: { optional: themedImage }, screenshot: { optional: image }, gallery: arrayOf(image),
  repositoryUrl: { optional: url }, liveUrl: { optional: url }, seo: { optional: seo },
});
const journey = objectOf<JourneyEntry>({
  ...item, type: oneOf(["education", "experience"]), title: text, place: text,
  startDate: { optional: date }, endDate: { optional: date }, current: flag,
  description: { optional: text },
}, dateOrder("startDate", "endDate"));
const certification = objectOf<Certification>({
  ...item, title: text, issuer: text, issueDate: { optional: date }, expiryDate: { optional: date },
  credentialId: { optional: text }, verificationUrl: { optional: url }, preview: { optional: image },
}, dateOrder("issueDate", "expiryDate"));
const social = objectOf<SocialLink>({ ...item, platform: text, label: text, url });

const labels = objectOf<PortfolioLabels>({
  work: text, cv: text, theme: text, slider: text, hint: text, skillExample: text,
  allProjects: text, projectOverview: text, role: text, technologies: text,
  problem: text, solution: text, sketch: text, final: text, projectSlider: text,
  repository: text, liveDemo: text, previous: text, next: text, all: text,
  education: text, experience: text, present: text, viewCertificate: text,
  verifyCertificate: text, email: text, copyEmail: text, copied: text,
  copyFailed: text, backToTop: text,
});
const colors = objectOf<ThemeColors>({
  background: color, text: color, accent: color, border: color, mutedText: color, surface: color,
});
const theme = objectOf<ThemeConfig>({
  defaultMode: oneOf(["system", "light", "dark"]), light: colors, dark: colors,
});
const animations = objectOf<AnimationSettings>({
  enabled: flag, durationMs: duration, hoverEffects: flag, scrollReveal: flag, heroTransition: flag,
});
const footer = objectOf<FooterContent>({ visible: flag, showName: flag, showBackToTop: flag });

const portfolio = objectOf<PortfolioContent>({
  schemaVersion: version, name: text, initials: text, headline, roles: texts,
  status: { optional: text }, portrait: { optional: portrait }, about: { optional: text },
  interests: texts, sections: arrayOf(section, ["id"]), skills: arrayOf(group, ["id"]),
  projects: arrayOf(project, ["id", "slug"]), journey: arrayOf(journey, ["id"]),
  certifications: arrayOf(certification, ["id"]), email: { optional: email },
  cv: { optional: cv }, socialLinks: arrayOf(social, ["id"]), labels, illustrations,
  theme, animations, seo, footer,
});

export function validatePortfolioContent(input: unknown): ValidationResult<PortfolioContent> {
  const errors: ValidationError[] = [];
  return portfolio(input, "$", errors) ? { success: true, data: input } : { success: false, errors };
}

export function isPortfolioContent(input: unknown): input is PortfolioContent {
  return validatePortfolioContent(input).success;
}
