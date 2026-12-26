import type { SectionId } from "../lib/content/types";

export type PageEdge = "top" | "bottom" | undefined;

interface SectionPosition {
  readonly id: SectionId;
  readonly top: number;
}

// Positions follow document order. The last start at or above the line wins.
export function activeSectionAt(
  positions: readonly SectionPosition[],
  line: number,
  edge: PageEdge,
): SectionId | undefined {
  if (edge === "top") return positions[0]?.id;
  if (edge === "bottom") return positions.at(-1)?.id;

  let active: SectionId | undefined;
  for (const { id, top } of positions) {
    if (top <= line) active = id;
  }
  return active;
}
