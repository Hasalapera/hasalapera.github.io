import assert from "node:assert/strict";
import { legacyFixture } from "./legacy-fixture.mts";
import { test } from "node:test";
import type { PortfolioContent } from "../lib/content/types.ts";
import {
  isPortfolioContent, validatePortfolioContent, type ValidationErrorCode,
} from "../lib/content/validate.ts";

// Synthetic data only. Each test gets independent objects, including image variants.
function image(alt = "Test image") {
  return { src: "fixtures/test-1.webp", alt, width: 320, height: 240 };
}
function artwork(alt = "") {
  return { light: image(alt), dark: image(alt) };
}
function fixture() {
  return {
    schemaVersion: 1, name: "Test", initials: "T", headline: ["One", "Two"],
    roles: ["Role"], interests: ["Interest"], about: "Description", status: "Available",
    email: "test+1@example.org", cv: "files/test.pdf",
    portrait: { photo: image(), sketch: artwork() },
    sections: [
      { id: "work", visible: false, title: "Work", navigationLabel: "Work", showInNavigation: true },
      { id: "home", visible: true, title: "Home", navigationLabel: "Home", showInNavigation: false },
    ],
    skills: [{
      id: "group_1", visible: true, title: "Group", illustration: artwork(),
      skills: [
        { id: "a", name: "A", example: "First", visible: true },
        { id: "b", name: "B", example: "Second", visible: false },
      ],
    }],
    projects: [{
      id: "p-1", visible: true, slug: "test-1", title: "Test", summary: "Short",
      description: "Description", role: "Role", technologies: ["A", "B"],
      problem: "Problem", solution: "Solution", featured: false, sketch: artwork("Sketch"),
      screenshot: image(), gallery: [image(), image()], liveUrl: "http://example.org",
      repositoryUrl: "https://example.org/repo", seo: { title: "Test", description: "Text", socialImage: image() },
    }],
    journey: [{
      id: "j1", visible: true, type: "education", title: "Test", place: "Place",
      startDate: "2024-02-29", endDate: "2025-01", current: false, description: "Text",
    }],
    certifications: [{
      id: "c1", visible: true, title: "Test", issuer: "Issuer", issueDate: "2024",
      expiryDate: "2025-02-28", credentialId: "reference", verificationUrl: "https://example.org/verify",
      preview: image(),
    }],
    socialLinks: [{ id: "link1", visible: true, platform: "Test", label: "Label", url: "https://example.org/" }],
    labels: {
      work: "Work", cv: "CV", theme: "Theme", slider: "Slider", hint: "Hint",
      skillExample: "Example", allProjects: "All", projectOverview: "Overview", role: "Role",
      technologies: "Tools", problem: "Problem", solution: "Solution", sketch: "Sketch",
      final: "Final", projectSlider: "Compare", repository: "Repo", liveDemo: "Demo",
      previous: "Previous", next: "Next", all: "All", education: "Education",
      experience: "Experience", present: "Present", viewCertificate: "View", verifyCertificate: "Verify",
      email: "Email", copyEmail: "Copy", copied: "Copied", copyFailed: "Failed", backToTop: "Top",
    },
    illustrations: { desk: artwork(), bridge: artwork(), envelope: artwork() },
    theme: {
      defaultMode: "system",
      light: { background: "#FFFFFF", text: "#111111", accent: "#aBc123", border: "#222222", mutedText: "#333333", surface: "#F3F8F7" },
      dark: { background: "#111111", text: "#FFFFFF", accent: "#00AAff", border: "#777777", mutedText: "#dddddd", surface: "#222222" },
    },
    animations: { enabled: true, durationMs: 120.5, hoverEffects: true, scrollReveal: true, heroTransition: false },
    seo: { title: "Title", description: "Description", socialImage: image() },
    footer: { visible: true, showName: true, showBackToTop: false },
  } satisfies PortfolioContent;
}

function valid(input: unknown) {
  const before = structuredClone(input);
  const result = validatePortfolioContent(input);
  assert.equal(result.success, true, JSON.stringify(result));
  assert.equal(result.data, input);
  assert.ok(isPortfolioContent(input));
  assert.deepEqual(validatePortfolioContent(input), result);
  assert.deepEqual(input, before);
}

function invalid(input: unknown, path: string, code?: ValidationErrorCode) {
  const result = validatePortfolioContent(input);
  assert.equal(result.success, false, "Expected rejection at " + path);
  assert.equal(isPortfolioContent(input), false);
  assert.deepEqual(validatePortfolioContent(input), result);
  assert.ok(result.errors.some(e => e.path === path && (!code || e.code === code)), JSON.stringify(result.errors));
  return result.errors;
}

test("full v1 data and all theme preferences", () => {
  const data = fixture();
  for (const defaultMode of ["light", "dark", "system"]) {
    valid({ ...data, theme: { ...data.theme, defaultMode } });
  }
  for (const id of ["home", "work", "about", "skills", "journey", "certifications", "contact"]) {
    valid({ ...data, sections: [{ ...data.sections[0], id }] });
  }
});

test("no optional fields, empty collections and disabled motion", () => {
  const { name, initials, headline, labels, theme, footer, animations } = fixture();
  valid({
    schemaVersion: 1, name, initials, headline, labels, theme, footer,
    roles: [], interests: [], sections: [], skills: [], projects: [], journey: [],
    certifications: [], socialLinks: [], illustrations: {}, seo: {},
    animations: { ...animations, enabled: false, durationMs: 0 },
  } satisfies PortfolioContent);
});

test("ongoing education, absent dark variant, experience and local skill IDs", () => {
  const data = fixture();
  const { endDate, ...education } = data.journey[0];
  valid({
    ...data, journey: [{ ...education, current: true }, { ...education, type: "experience", id: "j2" }],
    skills: [...data.skills, { ...data.skills[0], id: "group_2" }],
    illustrations: { desk: { light: image("") } },
  });
});

test("root types, own properties, strict version and unknown keys", () => {
  for (const value of [null, undefined, 0, false, "data", [], new Date()]) invalid(value, "$", "INVALID_TYPE");
  const data = fixture();
  for (const schemaVersion of [0, 2, "1", null, undefined]) {
    invalid({ ...data, schemaVersion }, "schemaVersion", "INVALID_SCHEMA_VERSION");
  }
  invalid(Object.create(data), "$", "INVALID_TYPE");
  invalid({ ...data, extra: true }, "extra", "UNKNOWN_FIELD");
  invalid({ ...data, seo: { "a.b": 1 } }, 'seo["a.b"]', "UNKNOWN_FIELD");
  invalid({ ...data, seo: JSON.parse('{"__proto__":{}}') }, "seo.__proto__", "UNKNOWN_FIELD");
  const { theme, ...missing } = data;
  assert.equal(invalid(missing, "theme", "REQUIRED_FIELD").length, 1);
});

test("arrays reject named properties and report gaps without scanning empty slots", () => {
  const data = fixture();
  const roles = Object.assign(["Role"], { extra: true });
  invalid({ ...data, roles }, "roles.extra", "UNKNOWN_FIELD");
  const interests: string[] = [];
  interests[1_000_000] = "Interest";
  assert.equal(invalid({ ...data, interests }, "interests[0]", "REQUIRED_FIELD").length, 1);
});

test("omitted project and certification details need no defaults", () => {
  const data = fixture();
  const { id, visible, slug, title, summary, description, role, problem, solution, featured } = data.projects[0];
  valid({
    ...data,
    projects: [{
      id, visible, slug, title, summary, description, role, problem, solution, featured,
      technologies: [], gallery: [],
    }],
    certifications: [{ id: "cert", visible: true, title: "Test", issuer: "Issuer" }],
  } satisfies PortfolioContent);
});

test("every provided field and every array element rejects null at its exact path", () => {
  const data = fixture();
  function visit(container: object, path: string) {
    for (const [key, original] of Object.entries(container)) {
      const child = Array.isArray(container) ? path + "[" + key + "]" : path ? path + "." + key : key;
      Reflect.set(container, key, null);
      invalid(data, child);
      Reflect.set(container, key, original);
      if (typeof original === "object" && original !== null) visit(original, child);
    }
  }
  visit(data, "");
  valid(data);
});

test("text, tuple length, sparse arrays and invalid optional values", () => {
  const data = fixture();
  for (const key of ["name", "initials", "about", "status", "email", "cv"]) {
    for (const bad of ["", "  ", undefined]) invalid({ ...data, [key]: bad }, key);
  }
  for (const headline of [[], ["a"], ["a", "b", "c"]]) invalid({ ...data, headline }, "headline");
  invalid({ ...data, roles: ["first", 2] }, "roles[1]", "INVALID_TYPE");
  invalid({ ...data, interests: Array(1) }, "interests[0]");
  invalid({ ...data, portrait: { photo: image() } }, "portrait.sketch", "REQUIRED_FIELD");
  invalid({ ...data, illustrations: { bridge: { dark: image() } } }, "illustrations.bridge.light");
  invalid({ ...data, seo: { description: "" } }, "seo.description");
  for (const key of Object.keys(data.labels)) {
    invalid({ ...data, labels: { ...data.labels, [key]: "\t" } }, "labels." + key);
  }
});

test("duplicate IDs in each collection, duplicate slugs and invalid section IDs", () => {
  const data = fixture();
  for (const key of ["sections", "skills", "projects", "journey", "certifications", "socialLinks"] as const) {
    const first = data[key][0];
    invalid({ ...data, [key]: [first, first] }, key + "[1].id", "DUPLICATE_ID");
  }
  const project = data.projects[0];
  invalid({ ...data, projects: [project, { ...project, id: "new", visible: false }] }, "projects[1].slug", "DUPLICATE_SLUG");
  invalid({ ...data, sections: [{ ...data.sections[0], id: "other" }] }, "sections[0].id", "INVALID_SECTION");
  data.skills[0].skills[1].id = "a";
  invalid(data, "skills[0].skills[1].id", "DUPLICATE_ID");
});

test("ID and project slug syntax", () => {
  const data = fixture();
  for (const id of ["", " ", "a b", "../x", "a--b", "-x"]) {
    invalid({ ...data, projects: [{ ...data.projects[0], id }] }, "projects[0].id", "INVALID_ID");
  }
  for (const slug of ["", "../a", "a/b", "a--b", "A", "a_b", "%2e", "a-", "a?b"]) {
    invalid({ ...data, projects: [{ ...data.projects[0], slug }] }, "projects[0].slug", "INVALID_SLUG");
  }
});

test("journey types, leap years and date ranges at shared precision", () => {
  const data = fixture();
  const entry = data.journey[0];
  for (const type of ["Education", "internship", "other"]) {
    invalid({ ...data, journey: [{ ...entry, type }] }, "journey[0].type");
  }
  for (const startDate of ["", "0000", "2025-00", "2025-13", "2023-02-29", "1900-02-29", "2024-04-31", "today"]) {
    invalid({ ...data, journey: [{ ...entry, startDate }] }, "journey[0].startDate", "INVALID_DATE");
  }
  valid({ ...data, journey: [{ ...entry, endDate: "2024" }] });
  entry.endDate = "2024-02-28";
  invalid(data, "journey[0].endDate", "INVALID_DATE");
  data.certifications[0].expiryDate = "2023-12";
  invalid(data, "certifications[0].expiryDate", "INVALID_DATE");
});

test("required theme colors, preference and booleans", () => {
  const data = fixture();
  invalid({ ...data, theme: { ...data.theme, defaultMode: "auto" } }, "theme.defaultMode");
  for (const mode of ["light", "dark"] as const) {
    for (const key of Object.keys(data.theme[mode])) {
      const colors = { ...data.theme[mode] };
      Reflect.deleteProperty(colors, key);
      invalid({ ...data, theme: { ...data.theme, [mode]: colors } }, "theme." + mode + "." + key, "REQUIRED_FIELD");
    }
  }
  for (const bad of ["white", "#GGGGGG", "#12345", "", "var(--a)", "#abcdef00"]) {
    data.theme.dark.border = bad;
    invalid(data, "theme.dark.border", "INVALID_COLOR");
  }
  for (const key of ["enabled", "hoverEffects", "scrollReveal", "heroTransition"]) {
    invalid({ ...data, animations: { ...data.animations, [key]: "true" } }, "animations." + key, "INVALID_TYPE");
  }
});

test("finite non-negative durations without a maximum", () => {
  const data = fixture();
  for (const durationMs of [-1, NaN, Infinity, -Infinity, "0"]) {
    invalid({ ...data, animations: { ...data.animations, durationMs } }, "animations.durationMs", "INVALID_NUMBER");
  }
  valid({ ...data, animations: { ...data.animations, durationMs: 1e9 } });
});

test("external URL and email policy", () => {
  const data = fixture();
  for (const url of ["javascript:alert(1)", "file:///a", "data:,a", "vbscript:x", "//example.org",
    "https:///a", "http://", "https://[", "https://a b", "https://a\nb", "https://u:p@example.org"]) {
    data.socialLinks[0].url = url;
    invalid(data, "socialLinks[0].url", "INVALID_URL");
  }
  for (const email of ["a", "@example.org", "a@@example.org", "a@b", "a..b@example.org", "a@b-.org", "a b@c.org"]) {
    invalid({ ...fixture(), email }, "email", "INVALID_EMAIL");
  }
});

test("relative media paths, file extensions, dimensions and image purpose", () => {
  const data = fixture();
  const second = data.projects[0].gallery[1];
  for (const src of ["../x.png", "a/../x.png", "..\\x.png", "a/%2E%2e/x.png", "%252e%252e/x.png",
    "/media/x.png", "//host/x.png", "C:/x.png", "file:x.png", "data:x.png", "https://host/x.png",
    "x\0.png", "a//x.png", "./x.png", "x.png?q", "x.pdf", "x.png\n"]) {
    second.src = src;
    invalid(data, "projects[0].gallery[1].src", "INVALID_PATH");
  }
  second.src = "gallery/a.2.PNG";
  valid(data);
  for (const cv of ["../cv.pdf", "x.png", "https://example.org/cv.pdf", "%2fcv.pdf"]) {
    invalid({ ...data, cv }, "cv", "INVALID_PATH");
  }
  for (const value of [0, -1, 1.5, NaN, Infinity]) {
    second.height = value;
    invalid(data, "projects[0].gallery[1].height", "INVALID_NUMBER");
  }
  second.height = 10;
  second.alt = "";
  invalid(data, "projects[0].gallery[1].alt");
  data.illustrations.desk.dark.alt = " ";
  invalid(data, "illustrations.desk.dark.alt");
});

test("independent errors are deterministic, do not expose values and leave input unchanged", () => {
  const data = fixture();
  data.projects[0].slug = "../private-value";
  data.theme.light.background = "white";
  data.animations.durationMs = -1;
  const before = structuredClone(data);
  const errors = invalid(data, "projects[0].slug", "INVALID_SLUG");
  assert.deepEqual(errors.map(e => [e.path, e.code]), [
    ["projects[0].slug", "INVALID_SLUG"],
    ["theme.light.background", "INVALID_COLOR"],
    ["animations.durationMs", "INVALID_NUMBER"],
  ]);
  assert.ok(errors.every(e => e.message && !e.message.includes("private-value")));
  assert.deepEqual(data, before);
});

test("the unversioned starter cannot pass v1 validation", () => {
  const raw: unknown = legacyFixture();
  const snapshot = structuredClone(raw);
  invalid(raw, "schemaVersion", "REQUIRED_FIELD");
  assert.deepEqual(raw, snapshot);
});
