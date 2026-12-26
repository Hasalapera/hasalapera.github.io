"use client";

import { useEffect, useState } from "react";
import { PortfolioPage } from "../../../components/layout/PortfolioPage";
import { ProjectDetails } from "../../../components/sections/WorkSection";
import { getVisibleProjects } from "../../../lib/content/selectors";
import { validatePortfolioContent } from "../../../lib/content/validate";
import type { PortfolioContent } from "../../../lib/content/types";
import { themeCss } from "../../../lib/theme/theme";
import { PageMotion } from "../../../components/interactive/PageMotion";
import "../../../app/globals.css";

export default function Preview() {
  const [state, set] = useState<{ content: PortfolioContent; dark: boolean; target: string }>();
  const [slug, project] = useState("");
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.origin !== location.origin || event.source !== parent || event.data?.type !== "draft") return;
      const result = validatePortfolioContent(event.data.content);
      if (!result.success) return;
      set({ content: result.data, dark: event.data.dark, target: event.data.target });
    }
    function follow(event: MouseEvent) {
      const link = (event.target as Element).closest("a");
      if (!link) return;
      event.preventDefault();
      if (link.origin !== location.origin) return;
      const match = link.pathname.match(/^\/projects\/([a-z0-9-]+)\/$/);
      if (match || link.hash) {
        project(match?.[1] ?? "");
        requestAnimationFrame(() => {
          const section = document.getElementById(link.hash.slice(1));
          if (section) section.scrollIntoView();
          else window.scrollTo(0, 0);
        });
      }
    }
    window.addEventListener("message", receive);
    document.addEventListener("click", follow);
    parent.postMessage("preview-ready", location.origin);
    return () => {
      window.removeEventListener("message", receive);
      document.removeEventListener("click", follow);
    };
  }, []);
  useEffect(() => {
    if (!state) return;
    const root = document.documentElement;
    root.dataset.theme = state.dark ? "dark" : "light";
    const settings = state.content.animations;
    root.style.setProperty("--duration", settings.durationMs + "ms");
    root.toggleAttribute("data-motion", settings.enabled && settings.durationMs > 0);
    root.toggleAttribute("data-hover", settings.enabled && settings.hoverEffects && settings.durationMs > 0);
  }, [state, slug]);
  useEffect(() => {
    project("");
    const id = requestAnimationFrame(() => {
      const target = document.getElementById(state?.target ?? "");
      window.scrollTo({ top: target?.offsetTop ?? 0, behavior: "instant" });
    });
    return () => cancelAnimationFrame(id);
  }, [state?.target]);
  if (!state) return null;
  const p = state.content;
  const projects = getVisibleProjects(p);
  const selected = projects.find(x => x.slug === slug);
  return <>
    <style>{themeCss(p.theme)}</style>
    {selected ? <ProjectDetails project={selected} projects={projects} labels={p.labels} /> : <PortfolioPage portfolio={p} />}
    <PageMotion settings={p.animations} />
  </>;
}
