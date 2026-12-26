import type { ThemeColors, ThemeConfig, ThemeMode, ThemePreference } from "../content/types";

export const storageKey = "hp-theme";
export const darkQuery = "(prefers-color-scheme: dark)";

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

export function resolveThemeMode(
  defaultMode: ThemePreference,
  saved: unknown,
  system?: ThemeMode,
): ThemeMode {
  if (isThemeMode(saved)) return saved;
  if (defaultMode === "system" && isThemeMode(system)) return system;
  return isThemeMode(defaultMode) ? defaultMode : "light";
}

// Only validated six-digit hex values enter these fixed declarations.
function palette(colors: Readonly<ThemeColors>, mode: ThemeMode): string {
  const tokens = {
    background: "--bg:" + colors.background,
    text: "--ink:" + colors.text,
    accent: "--accent:" + colors.accent,
    border: "--border:" + colors.border,
    mutedText: "--muted-text:" + colors.mutedText,
    surface: "--surface:" + colors.surface,
  } satisfies Record<keyof ThemeColors, string>;

  return [`color-scheme:${mode}`, ...Object.values(tokens)].join(";");
}

export function themeCss(theme: Readonly<ThemeConfig>): string {
  const light = palette(theme.light, "light");
  const dark = palette(theme.dark, "dark");
  return `:root{${light}}:root[data-theme="dark"]{${dark}}` +
    `@media ${darkQuery}{:root:not([data-theme]){${dark}}}`;
}
