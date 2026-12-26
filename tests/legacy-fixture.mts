import type { LegacyPortfolioInput } from "../lib/content/types.ts";

// Synthetic v0 data keeps legacy tests independent of the editable live file.
export function legacyFixture(): LegacyPortfolioInput {
  return {
    name: "Test", initials: "T", headline: ["One", "Two"], roles: ["B", "A"],
    status: "Available", about: "Original text", interests: ["Two", "One"],
    portrait: { photo: "", sketch: "", darkSketch: "", alt: "Test" },
    journey: [
      { type: "Education", title: "Title", place: "Place", dates: "2024 – Present", description: "" },
      { type: "Experience", title: "Role", place: "Place", dates: "2022-01 to 2023-02-28", description: "Text" },
    ],
    projects: [], cv: "", email: "",
    labels: { home: "Start", about: "Bio", journey: "History", work: "View work", cv: "Read CV",
      contact: "Contact", theme: "Theme", slider: "Compare", hint: "Move" },
    theme: { light: ["#fffFfF", "#112233", "#aBCdEf"], dark: ["#333333", "#EEEEEE", "#abc123"] },
  };
}
