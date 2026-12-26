import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "@fontsource-variable/caveat";
import { portfolio as data } from "../lib/content/load";
import { darkQuery, storageKey, themeCss } from "../lib/theme/theme";
import { motionPolicy } from "../lib/content/motion";
import { PageMotion } from "../components/interactive/PageMotion";
import "./globals.css";

// Only fixed application constants enter the script. The validated default
// comes from the html attribute, and CSS handles system mode without JS.
const init = `(()=>{
  const root=document.documentElement;
  let mode=root.dataset.themeDefault;
  try {
    const saved=localStorage.getItem("${storageKey}");
    if(saved==="light"||saved==="dark")mode=saved;
  } catch {}
  if(mode==="system"){
    mode="light";
    try { if(matchMedia("${darkQuery}").matches)mode="dark" } catch {}
  }
  root.dataset.theme=mode;
})()`;

export default function Layout({ children }: { children: React.ReactNode }) {
  const { defaultMode } = data.theme;
  const motion = motionPolicy(data.animations, false);
  return (
    <html
      lang="en"
      data-motion={motion.enabled || undefined}
      data-hover={motion.hoverEffects || undefined}
      style={{ "--duration": motion.durationMs + "ms" } as React.CSSProperties}
      data-theme-default={defaultMode}
      data-theme={defaultMode === "system" ? undefined : defaultMode}
      suppressHydrationWarning
    >
      <head>
        <style>{themeCss(data.theme)}</style>
        <script dangerouslySetInnerHTML={{ __html: init }} />
      </head>
      <body>{children}{motion.enabled && <PageMotion settings={motion} />}</body>
    </html>
  );
}
