import type { Metadata } from "next";
import { notFound } from "next/navigation";
import HomePage, { metadata } from "../HomePage";
import { ProjectDetails } from "../../components/sections/WorkSection";
import { portfolio } from "../../lib/content/load";
import { getProjectBySlug, getVisibleProjects } from "../../lib/content/selectors";
import { projectMetadata } from "../../lib/seo/metadata";
import { siteConfig } from "../../lib/seo/urls";

// The homepage keeps static export valid when there are no public projects.
export const dynamicParams = false;
export function generateStaticParams() {
  return [{ path: [] }, ...getVisibleProjects(portfolio).map(p => ({ path: ["projects", p.slug] }))];
}

type Props = { params: Promise<{ path?: string[] }> };

function resolveProject(path?: string[]) {
  if (!path?.length) return;
  if (path.length !== 2 || path[0] !== "projects") notFound();
  return getProjectBySlug(portfolio, path[1]) ?? notFound();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const project = resolveProject((await params).path);
  if (!project) return metadata;
  return projectMetadata(portfolio, siteConfig(process.env), project.slug) ?? notFound();
}

export default async function Page({ params }: Props) {
  const project = resolveProject((await params).path);
  if (!project) return <HomePage />;
  return <ProjectDetails project={project} projects={getVisibleProjects(portfolio)} labels={portfolio.labels} />;
}
