export type ThemeMode = "light" | "dark";
export type ThemePreference = ThemeMode | "system";

export interface ThemeColors {
  background: string;
  text: string;
  accent: string;
  border: string;
  mutedText: string;
  surface: string;
}

export interface ThemeConfig {
  defaultMode: ThemePreference;
  light: ThemeColors;
  dark: ThemeColors;
}

export interface AnimationSettings {
  enabled: boolean;
  durationMs: number;
  hoverEffects: boolean;
  scrollReveal: boolean;
  heroTransition: boolean;
}

export type SectionId =
  | "home"
  | "work"
  | "about"
  | "skills"
  | "journey"
  | "certifications"
  | "contact";

export interface ContentItem {
  readonly id: string;
  visible: boolean;
}

export interface SectionConfig extends ContentItem {
  readonly id: SectionId;
  title: string;
  navigationLabel: string;
  showInNavigation: boolean;
}

export interface ImageAsset {
  src: string;
  alt: string;
  width: number;
  height: number;
}

export interface ThemeImage {
  light: ImageAsset;
  dark?: ImageAsset;
}

export interface Portrait {
  photo: ImageAsset;
  sketch: ThemeImage;
}

export interface Skill extends ContentItem {
  name: string;
  example: string;
}

export interface SkillGroup extends ContentItem {
  title: string;
  illustration?: ThemeImage;
  skills: readonly Skill[];
}

export interface Project extends ContentItem {
  slug: string;
  title: string;
  summary: string;
  description: string;
  role: string;
  technologies: readonly string[];
  problem: string;
  solution: string;
  featured: boolean;
  sketch?: ThemeImage;
  screenshot?: ImageAsset;
  gallery: readonly ImageAsset[];
  repositoryUrl?: string;
  liveUrl?: string;
  seo?: SeoContent;
}

export type JourneyType = "education" | "experience";

export interface JourneyEntry extends ContentItem {
  type: JourneyType;
  title: string;
  place: string;
  startDate?: string;
  endDate?: string;
  current: boolean;
  description?: string;
}

export interface Certification extends ContentItem {
  title: string;
  issuer: string;
  issueDate?: string;
  expiryDate?: string;
  credentialId?: string;
  verificationUrl?: string;
  preview?: ImageAsset;
}

export interface SocialLink extends ContentItem {
  platform: string;
  label: string;
  url: string;
}

export interface PortfolioLabels {
  work: string;
  cv: string;
  theme: string;
  slider: string;
  hint: string;
  skillExample: string;
  allProjects: string;
  projectOverview: string;
  role: string;
  technologies: string;
  problem: string;
  solution: string;
  sketch: string;
  final: string;
  projectSlider: string;
  repository: string;
  liveDemo: string;
  previous: string;
  next: string;
  all: string;
  education: string;
  experience: string;
  present: string;
  viewCertificate: string;
  verifyCertificate: string;
  email: string;
  copyEmail: string;
  copied: string;
  copyFailed: string;
  backToTop: string;
}

export interface PortfolioIllustrations {
  desk?: ThemeImage;
  bridge?: ThemeImage;
  envelope?: ThemeImage;
}

export interface SeoContent {
  title?: string;
  description?: string;
  socialImage?: ImageAsset;
}

export interface FooterContent {
  visible: boolean;
  showName: boolean;
  showBackToTop: boolean;
}

export interface PortfolioContent {
  readonly schemaVersion: 1;
  name: string;
  initials: string;
  headline: readonly [string, string];
  roles: readonly string[];
  status?: string;
  portrait?: Portrait;
  about?: string;
  interests: readonly string[];
  sections: readonly SectionConfig[];
  skills: readonly SkillGroup[];
  projects: readonly Project[];
  journey: readonly JourneyEntry[];
  certifications: readonly Certification[];
  email?: string;
  cv?: string;
  socialLinks: readonly SocialLink[];
  labels: PortfolioLabels;
  illustrations: PortfolioIllustrations;
  theme: ThemeConfig;
  animations: AnimationSettings;
  seo: SeoContent;
  footer: FooterContent;
}

type LegacyColors = readonly [background: string, text: string, accent: string];

export interface LegacyPortfolioInput {
  schemaVersion?: never;
  name: string;
  initials: string;
  headline: readonly [string, string];
  roles: readonly string[];
  status: string;
  portrait: {
    photo: string;
    sketch: string;
    darkSketch: string;
    alt: string;
  };
  about: string;
  interests: readonly string[];
  journey: readonly {
    type: "Education" | "Experience";
    title: string;
    place: string;
    dates: string;
    description: string;
  }[];
  projects: readonly [];
  cv: string;
  email: string;
  labels: {
    home: string;
    about: string;
    journey: string;
    work: string;
    cv: string;
    contact: string;
    theme: string;
    slider: string;
    hint: string;
  };
  theme: Record<ThemeMode, LegacyColors>;
}
