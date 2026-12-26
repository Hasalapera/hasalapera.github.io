import type { PortfolioLabels, Project } from "../../lib/content/types";
import { normalizeBasePath } from "../../lib/media/paths";
import { ComparisonSlider } from "../interactive/ComparisonSlider";
import { ThemeToggle } from "../interactive/ThemeToggle";
import { SectionFrame } from "../layout/SectionFrame";
import { MediaImage, ThemeMediaImage } from "../shared/MediaImage";
import s from "./Portfolio.module.css";

const root = normalizeBasePath(process.env.NEXT_PUBLIC_BASE_PATH) + "/";
const href = (project: Project) => root + "projects/" + project.slug + "/";

export function WorkSection({ title, projects }: { title: string; projects: readonly Project[] }) {
  return <SectionFrame id="work" title={title} wide>
    <div className={s.gallery}>
      {projects.map(project => {
        const cover = project.screenshot ?? project.gallery[0];
        return <a className={s.card} key={project.id} href={href(project)}>
          {(project.sketch || cover) && <div className={s.cover}>
            {cover && <MediaImage asset={cover} />}
            {project.sketch && <div data-switch={!!cover}><ThemeMediaImage asset={project.sketch} /></div>}
          </div>}
          <h3>{project.title} ↗</h3>
          {project.technologies.length > 0 && <small>{project.technologies.join(" · ")}</small>}
          {!cover && !project.sketch && <p>{project.summary}</p>}
        </a>;
      })}
    </div>
  </SectionFrame>;
}

interface DetailsProps {
  readonly project: Project;
  readonly projects: readonly Project[];
  readonly labels: PortfolioLabels;
}

export function ProjectDetails({ project, projects, labels }: DetailsProps) {
  const index = projects.findIndex(item => item.id === project.id);
  const previous = projects[index - 1];
  const next = projects[index + 1];
  const sketch = project.sketch && <ThemeMediaImage asset={project.sketch} eager />;
  const final = project.screenshot && <MediaImage asset={project.screenshot} eager />;
  return <main className={s.detail}>
    <header>
      <a href={root + "#work"}>← {labels.allProjects}</a>
      <ThemeToggle label={labels.theme} />
    </header>
    <div className={s.overview}>
      <div>
        <h1>{project.title}</h1>
        <p>{project.summary}</p>
        <div className={s.actions}>
          {project.repositoryUrl && <a href={project.repositoryUrl}>{labels.repository} ↗</a>}
          {project.liveUrl && <a href={project.liveUrl}>{labels.liveDemo} ↗</a>}
        </div>
      </div>
      {(sketch || final) && <div className={s.screen}>
        {sketch && final
          ? <ComparisonSlider photo={final} sketch={sketch} label={labels.projectSlider}
              hint={labels.sketch + " ↔ " + labels.final} rectangular />
          : final ?? sketch}
      </div>}
    </div>
    <div className={s.facts}>
      {[[labels.projectOverview, project.description], [labels.role, project.role],
        [labels.technologies, project.technologies.join(" · ")], [labels.problem, project.problem],
        [labels.solution, project.solution]].map(([label, text], i) =>
        text && <div key={i}><h2>{label}</h2><p>{text}</p></div>)}
    </div>
    {project.gallery.map((asset, i) => <MediaImage asset={asset} key={i} />)}
    <nav>
      {previous && <a href={href(previous)}>← {labels.previous} · {previous.title}</a>}
      {next && <a href={href(next)}>{labels.next} · {next.title} →</a>}
    </nav>
  </main>;
}
