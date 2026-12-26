import type { ThemeColors } from "../content/types";

// WCAG 2.2 relative luminance for opaque, validated sRGB #RRGGBB colors.
function linear(channel: number): number {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new RangeError("Expected #RRGGBB");
  const rgb = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * linear(rgb >> 16) +
    0.7152 * linear((rgb >> 8) & 255) +
    0.0722 * linear(rgb & 255);
}

export function contrastRatio(foreground: string, background: string): number {
  const a = relativeLuminance(foreground);
  const b = relativeLuminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

// Advisory checks for the current UI and future editor. Compare unrounded ratios.
export function themeContrast(colors: Readonly<ThemeColors>) {
  const pairs = [
    ["text", "background", 4.5],
    ["mutedText", "background", 4.5],
    ["text", "surface", 4.5],
    ["accent", "background", 3],
    ["accent", "surface", 3],
    ["border", "background", 3],
    ["border", "surface", 3],
    ["border", "text", 3],
  ] as const;
  return pairs.map(([foreground, background, minimum]) => {
    const ratio = contrastRatio(colors[foreground], colors[background]);
    return { foreground, background, minimum, ratio, passes: ratio >= minimum };
  });
}
