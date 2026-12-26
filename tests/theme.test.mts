import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { ThemeConfig } from "../lib/content/types.ts";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { contrastRatio, relativeLuminance, themeContrast } from "../lib/theme/contrast.ts";
import { isThemeMode, resolveThemeMode, themeCss } from "../lib/theme/theme.ts";

const checked = validatePortfolioContent(JSON.parse(readFileSync(
  new URL("../content/portfolio.json", import.meta.url), "utf8",
)));
if (!checked.success) assert.fail(JSON.stringify(checked.errors));
const profile = checked.data;

test("only explicit stored light or dark choices override every default and system signal", () => {
  for (const saved of ["light", "dark"] as const) {
    assert.ok(isThemeMode(saved));
    for (const preference of ["light", "dark", "system"] as const) {
      for (const system of ["light", "dark", undefined] as const) {
        assert.equal(resolveThemeMode(preference, saved, system), saved);
      }
    }
  }
});

test("missing and malformed saved values defer to the configured preference", () => {
  for (const saved of [undefined, null, "", "system", "DARK", " light", "false", false, {}, 1]) {
    assert.equal(isThemeMode(saved), false);
    assert.equal(resolveThemeMode("dark", saved, "light"), "dark");
    assert.equal(resolveThemeMode("light", saved, "dark"), "light");
    assert.equal(resolveThemeMode("system", saved, "light"), "light");
    assert.equal(resolveThemeMode("system", saved, "dark"), "dark");
  }
});

test("missing system detection falls back to light without overriding a fixed default", () => {
  assert.equal(resolveThemeMode("system", undefined), "light");
  assert.equal(resolveThemeMode("dark", null), "dark");
  assert.equal(resolveThemeMode("light", undefined), "light");
});

const custom: ThemeConfig = {
  defaultMode: "dark",
  light: { background: "#fFeEdd", text: "#112233", accent: "#124399",
    border: "#445566", mutedText: "#566677", surface: "#EFEFEF" },
  dark: { background: "#141516", text: "#AbCdEf", accent: "#0DEFa1",
    border: "#909090", mutedText: "#BDCABD", surface: "#222334" },
};

test("both validated palettes map by name to six CSS variables and a no-script system rule", () => {
  for (const theme of [profile.theme, custom]) {
    const result = validatePortfolioContent({ ...profile, theme });
    if (!result.success) assert.fail(JSON.stringify(result.errors));
    const css = themeCss(result.data.theme);
    for (const mode of ["light", "dark"] as const) {
      const selector = mode === "light" ? ":root" : ':root[data-theme="dark"]';
      const body = css.split(selector + "{")[1].split("}")[0];
      const colors = theme[mode];
      assert.deepEqual(Object.fromEntries(body.split(";").map(pair => pair.split(":"))), {
        "color-scheme": mode, "--bg": colors.background, "--ink": colors.text,
        "--accent": colors.accent, "--border": colors.border,
        "--muted-text": colors.mutedText, "--surface": colors.surface,
      });
      if (mode === "dark") {
        assert.ok(css.includes("@media (prefers-color-scheme: dark){:root:not([data-theme]){" + body + "}"));
      }
    }
  }
});

test("the validation boundary rejects executable strings and CSS expressions", () => {
  for (const accent of ["#fff", "var(--ink)", "#000000;display:none", "</style><script>"]) {
    const result = validatePortfolioContent({
      ...profile, theme: { ...custom, light: { ...custom.light, accent } },
    });
    assert.ok(!result.success);
    assert.ok(result.errors.some(error => error.path === "theme.light.accent" && error.code === "INVALID_COLOR"));
  }
});

test("frozen palettes produce deterministic output without browser APIs or mutation", () => {
  const copy = structuredClone(custom);
  Object.freeze(custom.light);
  Object.freeze(custom.dark);
  Object.freeze(custom);
  const first = themeCss(custom);
  themeCss(profile.theme);
  assert.equal(themeCss(custom), first);
  assert.deepEqual(themeContrast(custom.light), themeContrast(copy.light));
  assert.deepEqual(custom, copy);
});

test("sRGB luminance and WCAG contrast match reference colors in either order", () => {
  assert.equal(relativeLuminance("#000000"), 0);
  assert.equal(relativeLuminance("#FFFFFF"), 1);
  assert.equal(relativeLuminance("#FF0000"), 0.2126);
  assert.equal(contrastRatio("#000000", "#FFFFFF"), 21);
  assert.equal(contrastRatio("#ffffff", "#000000"), 21);
  assert.equal(contrastRatio("#ffAAbb", "#FFAAbb"), 1);
  assert.throws(() => contrastRatio("red", "#ffffff"), RangeError);
});

test("contrast advice distinguishes text and control thresholds before rounding", () => {
  const colors = { ...custom.light, background: "#FFFFFF", text: "#777777",
    mutedText: "#767676", accent: "#777777", border: "#EEEEEE" };
  const againstPage = themeContrast(colors).filter(pair => pair.background === "background");
  assert.deepEqual(againstPage.map(p => [p.foreground, p.passes]), [
    ["text", false], ["mutedText", true], ["accent", true], ["border", false],
  ]);
});

test("both published palettes report foreground, focus, surface and divider contrast", t => {
  for (const mode of ["light", "dark"] as const) {
    const colors = profile.theme[mode];
    const checks = themeContrast(colors);
    assert.ok(checks.some(p => p.foreground === "border" && p.background === "text"));
    assert.ok(checks.some(p => p.foreground === "text" && p.background === "surface"));
    for (const p of checks) {
      assert.equal(p.ratio, contrastRatio(colors[p.foreground], colors[p.background]));
      assert.equal(p.passes, p.ratio >= p.minimum);
      t.diagnostic([mode, p.foreground, p.background, p.ratio.toFixed(3), p.passes].join(" "));
    }
  }
});
