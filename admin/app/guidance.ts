import type { Page } from "./Fields";

export const guidance: Record<Page, string> = {
  Overview: "Check the last save, preview your draft and see which version is live.",
  Profile: "Edit your name, headline, roles and About text. Change your portrait in Media.",
  Projects: "Add case studies, screenshots and links. The slug becomes the project’s web address.",
  Skills: "Group your skills by topic. Give each skill a name and an example of how you use it.",
  "My Journey": "Add education and work experience. Choose Ongoing for a role you still hold.",
  Certificates: "Add an issuer, dates and optional proof. Visitors open the details to see your links.",
  Contact: "Choose the public email address and social profiles visitors can use to reach you.",
  Media: "Upload your CV, portrait and illustrations. Save the draft to keep new uploads.",
  Sections: "Reorder the homepage and choose which sections appear on the page and in navigation.",
  Appearance: "Set the starting theme, adjust light and dark colors and control animation speed.",
  Labels: "Change the words visitors see on buttons, links and other controls across the site.",
  "SEO & footer": "Edit search and social previews, then choose what appears at the bottom of the page.",
};

const destinations: Record<string, Page> = {
  projects: "Projects", skills: "Skills", journey: "My Journey", certifications: "Certificates",
  email: "Contact", socialLinks: "Contact", portrait: "Media", cv: "Media", illustrations: "Media",
  sections: "Sections", theme: "Appearance", animations: "Appearance", labels: "Labels",
  seo: "SEO & footer", footer: "SEO & footer",
};

export function fieldLocation(path: string) {
  const [root, ...rest] = path.split(".");
  const page = destinations[root.split("[")[0]] ?? "Profile";
  const label = (rest.length && !root.includes("[") ? rest : [root, ...rest])
    .map(part => part.replace(/\[(\d+)\]/g, (_, n) => " " + (Number(n) + 1))
      .replace(/[A-Z]/g, c => " " + c.toLowerCase()))
    .join(" / ");
  return { page, label };
}
