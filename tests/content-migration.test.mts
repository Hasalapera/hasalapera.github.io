import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { fileURLToPath } from "node:url";
import { test, type TestContext } from "node:test";
import {
  existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { migratePortfolioContent, type MigrationOptions } from "../lib/content/migrate.mts";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { digest, prepare, rollback } from "../scripts/migrate-content.mts";
import { legacyFixture } from "./legacy-fixture.mts";

function convert(input: unknown, options?: MigrationOptions) {
  const before = structuredClone(input);
  const result = migratePortfolioContent(input, options);
  assert.deepEqual(input, before);
  assert.equal(result.success, true, JSON.stringify(result));
  assert.ok(validatePortfolioContent(result.data).success);
  assert.ok(validatePortfolioContent(JSON.parse(JSON.stringify(result.data))).success);
  return result;
}
function reject(input: unknown, path: string, options?: MigrationOptions) {
  const result = migratePortfolioContent(input, options);
  assert.equal(result.success, false);
  assert.ok(result.errors.some(e => e.path === path), JSON.stringify(result.errors));
}

test("legacy profile values, order, all labels and empty collections survive", () => {
  const old = legacyFixture();
  const { data, migrated } = convert(old);
  assert.ok(migrated);
  assert.equal(data.schemaVersion, 1);
  for (const key of ["name", "initials", "headline", "roles", "interests", "status", "about", "projects"] as const) {
    assert.deepEqual(data[key], old[key]);
  }
  for (const key of ["home", "about", "journey", "contact"] as const) {
    assert.equal(data.sections.find(s => s.id === key)?.navigationLabel, old.labels[key]);
  }
  for (const key of ["work", "slider", "theme", "hint", "cv"] as const) assert.equal(data.labels[key], old.labels[key]);
  for (const key of ["skills", "certifications", "socialLinks"] as const) assert.deepEqual(data[key], []);
  for (const key of ["email", "cv", "portrait"]) assert.ok(!Object.hasOwn(data, key));
  assert.ok(!Object.hasOwn(data.journey[0], "description"));
});

test("section order and visibility, animation defaults and exact custom colors", () => {
  const { data } = convert(legacyFixture());
  assert.deepEqual(data.sections.map(s => s.id), ["home", "work", "about", "skills", "journey", "certifications", "contact"]);
  assert.deepEqual(data.sections.filter(s => s.visible).map(s => s.id), ["home", "about", "journey"]);
  assert.deepEqual(data.animations, { enabled: true, durationMs: 400, hoverEffects: true, scrollReveal: true, heroTransition: true });
  assert.deepEqual(data.theme, {
    defaultMode: "system",
    light: { background: "#fffFfF", text: "#112233", accent: "#aBCdEf", border: "#767676", mutedText: "#505050", surface: "#F5F5F5" },
    dark: { background: "#333333", text: "#EEEEEE", accent: "#abc123", border: "#888888", mutedText: "#BDBDBD", surface: "#1C1C1C" },
  });
});

test("deterministic IDs, repeated titles, actual precision and explicit ongoing markers", () => {
  const old = legacyFixture();
  const raw = { ...old, journey: [...old.journey, old.journey[0]] };
  const first = convert(raw);
  assert.deepEqual(convert(raw), first);
  assert.deepEqual(first.data.journey.map(j => j.id), ["education-01", "experience-01", "education-02"]);
  assert.deepEqual(first.data.journey[0], { id: "education-01", visible: true, type: "education",
    title: "Title", place: "Place", startDate: "2024", current: true });
  assert.deepEqual(first.data.journey[1], { id: "experience-01", visible: true, type: "experience",
    title: "Role", place: "Place", startDate: "2022-01", endDate: "2023-02-28", description: "Text", current: false });
  const again = convert(first.data);
  assert.equal(again.migrated, false);
  assert.deepEqual(again.data, first.data);
  assert.equal(again.data, first.data);
});

test("blank dates need evidence and never fabricate dates", () => {
  const old = legacyFixture();
  const raw = { ...old, journey: [{ ...old.journey[0], dates: "" }] };
  reject(raw, "journey[0].dates");
  for (const current of [false, true]) {
    const entry = convert(raw, { currentByIndex: new Map([[0, current]]) }).data.journey[0];
    assert.equal(entry.current, current);
    assert.ok(!("startDate" in entry || "endDate" in entry));
  }
});

test("v1 IDs, user customizations, skills, certificates and links are unchanged", () => {
  const { data } = convert(legacyFixture());
  const customized = { ...data, animations: { ...data.animations, enabled: false, durationMs: 0 },
    sections: [...data.sections].reverse(), journey: [...data.journey].reverse(),
    skills: [{ id: "g", visible: true, title: "Group", skills: [{ id: "kept", visible: false, name: "Item", example: "Text" }] }],
    certifications: [{ id: "c", visible: true, title: "Test", issuer: "Test", verificationUrl: "https://example.org/" }],
    socialLinks: [{ id: "s", visible: true, platform: "Example", label: "Test", url: "https://example.org/" }] };
  const result = convert(customized);
  assert.equal(result.migrated, false);
  assert.deepEqual(result.data, customized);
  assert.deepEqual(result.warnings, []);
});

test("optional links and verified portrait dimensions, alt and dark variant", () => {
  const raw = { ...legacyFixture(), email: "test@example.org", cv: "docs/test.pdf",
    portrait: { photo: "a.png", sketch: "b.png", darkSketch: "c.png", alt: "Test image" } };
  const dimensions = new Map(["a.png","b.png","c.png"].map((name, i) => [name, { width: 10 + i, height: 12 }]));
  reject(raw, "portrait.photo");
  const { data } = convert(raw, { dimensions });
  assert.equal(data.cv, raw.cv);
  assert.equal(data.email, raw.email);
  assert.deepEqual(data.portrait?.photo, { src: "a.png", width: 10, height: 12, alt: "Test image" });
  assert.equal(data.portrait?.sketch.light.src, "b.png");
  assert.equal(data.portrait?.sketch.dark?.width, 12);
  dimensions.set("../bad.png", { width: 1, height: 1 });
  reject({ ...raw, portrait: { ...raw.portrait, photo: "../bad.png" } }, "portrait.photo.src", { dimensions });
});

test("reject malformed roots, incomplete shapes and unexpected content without dropping it", () => {
  for (const value of [undefined, null, 2, "text", [], false]) reject(value, "$");
  const old = legacyFixture();
  const { name, ...missing } = old;
  reject(missing, "name");
  reject({ ...old, headline: ["only"] }, "headline");
  reject({ ...old, roles: ["A", 2] }, "roles[1]");
  reject({ ...old, labels: { ...old.labels, other: "unknown" } }, "labels.other");
  reject({ ...old, portrait: { ...old.portrait, alt: "unique content" } }, "portrait.alt");
  reject({ ...old, projects: [{ title: "unmapped" }] }, "projects");
  for (const key of ["skills", "certifications", "socialLinks", "extra"]) reject({ ...old, [key]: [] }, key);
});

test("reject invalid themes, dates, journey values, media and contact information", () => {
  const old = legacyFixture();
  reject({ ...old, theme: { ...old.theme, dark: ["#000000"] } }, "theme.dark");
  reject({ ...old, theme: { ...old.theme, light: ["red", "#FFFFFF", "#222222"] } }, "theme.light.background");
  reject({ ...old, journey: [{ ...old.journey[0], type: "Other" }] }, "journey[0].type");
  for (const [dates, field] of [["spring", "dates"], ["2023-02-29", "startDate"], ["2024 - 2023", "endDate"]]) {
    reject({ ...old, journey: [{ ...old.journey[0], dates }] }, "journey[0]." + field);
  }
  reject({ ...old, email: "not-email" }, "email");
  reject({ ...old, cv: "../test.pdf" }, "cv");
});

test("never repair invalid v1 IDs or URLs and never downgrade unsupported versions", () => {
  const { data } = convert(legacyFixture());
  for (const schemaVersion of [0, 2, "1", null, undefined]) reject({ ...data, schemaVersion }, "schemaVersion");
  reject({ ...data, journey: [data.journey[0], data.journey[0]] }, "journey[1].id");
  reject({ ...data, journey: [{ ...data.journey[0], id: "a b" }] }, "journey[0].id");
  reject({ ...data, socialLinks: [{ id: "s", visible: true, label: "A", platform: "B", url: "javascript:x" }] }, "socialLinks[0].url");
  reject({ ...data, name: "" }, "name");
});

function workspace(t: TestContext, value = JSON.stringify(legacyFixture())) {
  const root = mkdtempSync(join(tmpdir(), "portfolio-migration-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, "content"));
  const path = join(root, "content/portfolio.json");
  writeFileSync(path, value, { mode: 0o640 });
  return { root, path, value };
}

test("dry run, exact backup, valid write, permissions and no second write or backup", t => {
  const { root, path, value } = workspace(t);
  const plan = prepare(root);
  assert.equal(readFileSync(path, "utf8"), value);
  assert.ok(!existsSync(join(root, "backups")));
  const saved = plan.commit();
  assert.ok(saved);
  assert.equal(readFileSync(saved, "utf8"), value);
  assert.equal(statSync(saved).mode & 0o777, 0o600);
  assert.equal(statSync(path).mode & 0o777, 0o640);
  assert.equal(digest(readFileSync(path)), plan.report.after);
  const stat = statSync(path, { bigint: true });
  assert.equal(prepare(root).commit(), undefined);
  assert.equal(statSync(path, { bigint: true }).mtimeNs, stat.mtimeNs);
  assert.deepEqual(readdirSync(join(root, "backups/content")), ["portfolio.legacy-v0.json"]);
  assert.deepEqual(readdirSync(join(root, "content")), ["portfolio.json"]);
});

test("existing backup never overwritten", t => {
  const { root } = workspace(t);
  mkdirSync(join(root, "backups/content"), { recursive: true });
  const existing = join(root, "backups/content/portfolio.legacy-v0.json");
  writeFileSync(existing, "older");
  const saved = prepare(root).commit();
  assert.ok(saved && saved !== existing);
  assert.equal(readFileSync(existing, "utf8"), "older");
});

test("parse and validation errors cause no writes", t => {
  for (const value of ["{", '{"name":1,"name":2}', '{"schemaVersion":2}', '{"schemaVersion":1}', '{}']) {
    const { root, path } = workspace(t, value);
    assert.throws(() => prepare(root));
    assert.equal(readFileSync(path, "utf8"), value);
    assert.ok(!existsSync(join(root, "backups")));
  }
});

test("concurrent edit or blocked backup stops replacement", t => {
  const { root, path, value } = workspace(t);
  const plan = prepare(root);
  writeFileSync(path, "newer edit");
  assert.throws(() => plan.commit(), /changed/);
  assert.equal(readFileSync(path, "utf8"), "newer edit");
  writeFileSync(path, value);
  writeFileSync(join(root, "backups"), "blocked");
  assert.throws(() => plan.commit(), /directory/);
  assert.equal(readFileSync(path, "utf8"), value);
});

test("failed final rename keeps the old bytes and cleans up the temporary file", t => {
  const { root, path, value } = workspace(t);
  const plan = prepare(root);
  const rename = t.mock.method(fs, "renameSync", () => { throw Error("Simulated rename failure"); });
  syncBuiltinESMExports();
  try {
    assert.throws(() => plan.commit(), /Simulated rename failure/);
  } finally {
    rename.mock.restore();
    syncBuiltinESMExports();
  }
  assert.equal(readFileSync(path, "utf8"), value);
  assert.deepEqual(readdirSync(join(root, "content")), ["portfolio.json"]);
  assert.equal(readFileSync(join(root, "backups/content/portfolio.legacy-v0.json"), "utf8"), value);
});

test("rollback preflights all files, preserves edits and restores exact original bytes", t => {
  const { root, path, value } = workspace(t);
  const plan = prepare(root);
  plan.commit();
  const dir = join(root, "backups/step-3.3");
  const rows = [plan.report.before + " " + plan.report.after + " content/portfolio.json"];
  const files = ["app/page.tsx", "app/layout.tsx", "README.md", "tests/content-validation.test.mts"];
  for (const file of files) {
    for (const base of [dir, root]) mkdirSync(join(base, file, ".."), { recursive: true });
    writeFileSync(join(dir, file), "old");
    writeFileSync(join(root, file), "new");
    rows.push([digest(Buffer.from("old")), digest(Buffer.from("new")), file].join(" "));
  }
  writeFileSync(join(dir, "recovery.txt"), rows.join("\n"));
  const page = join(root, "app/page.tsx");
  writeFileSync(page, "newer");
  assert.throws(() => rollback(root), /changed/);
  assert.equal(digest(readFileSync(path)), plan.report.after);
  assert.equal(readFileSync(page, "utf8"), "newer");
  writeFileSync(page, "new");
  const script = fileURLToPath(new URL("../scripts/migrate-content.mts", import.meta.url));
  execFileSync(process.execPath, [script, "--rollback"], { cwd: root, stdio: "pipe" });
  assert.equal(readFileSync(path, "utf8"), value);
  rollback(root);
  assert.equal(readFileSync(path, "utf8"), value);
  for (const file of files) assert.equal(readFileSync(join(root, file), "utf8"), "old");
});
