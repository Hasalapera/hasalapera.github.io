import type { ValidationError } from "../../lib/content/validate";
import type { ReactNode } from "react";
import type { PortfolioContent } from "../../lib/content/types";
import { themeContrast } from "../../lib/theme/contrast";
import s from "./editor.module.css";

export const pages = ["Overview", "Profile", "Projects", "Skills", "My Journey", "Certificates",
  "Contact", "Media", "Sections", "Appearance", "Labels", "SEO & footer"] as const;
export type Page = typeof pages[number];
export const target: Partial<Record<Page,string>> = {
  Profile: "home", Projects: "work", Skills: "skills", "My Journey": "journey",
  Certificates: "certifications", Contact: "contact", Media: "about",
};
type RecordValue = Record<string, unknown>;
type Change = (value: unknown) => void;
type Kind = "text" | "optional" | "long" | "flag" | "date" | "list" | "image" | "pdf" |
  "pair" | "portrait" | "seo" | "skills" | "gallery" | "mode" | "type" | "duration" | "color";
type Fields = Record<string, Kind>;
const project: Fields = {
  title: "text", slug: "text", visible: "flag", featured: "flag", summary: "text", description: "long",
  role: "text", technologies: "list", problem: "long", solution: "long", repositoryUrl: "optional",
  liveUrl: "optional", screenshot: "image", sketch: "pair", gallery: "gallery", seo: "seo",
};
const skill: Fields = { name: "text", example: "long", visible: "flag" };
const seo: Fields = { title: "optional", description: "optional", socialImage: "image" };
const section: Fields = { title: "text", navigationLabel: "text", visible: "flag", showInNavigation: "flag" };
const group: Fields = { title: "text", visible: "flag", skills: "skills" };
const journey: Fields = { type: "type", title: "text", place: "text", startDate: "date", endDate: "date",
  current: "flag", description: "long", visible: "flag" };
const cert: Fields = { title: "text", issuer: "text", issueDate: "date", expiryDate: "date",
  credentialId: "optional", verificationUrl: "optional", preview: "image", visible: "flag" };
const social: Fields = { platform: "text", label: "text", url: "text", visible: "flag" };
const names: Record<string,string> = {
  place: "School or company", visible: "Show on site", cv: "CV", url: "URL", durationMs: "Duration (ms)",
  repositoryUrl: "Repository URL", liveUrl: "Live URL", seo: "Search preview", current: "Ongoing",
};
const title = (key: string) => names[key] ?? key.replace(/[A-Z]/g, c => " " + c.toLowerCase()).replace(/^./, c => c.toUpperCase());
const confirmRemove = () => window.confirm("Remove this item from the draft? The original file stays on disk.");
const item = () => ({ id: crypto.randomUUID(), visible: true });
const empty = { src: "", alt: "", width: 0, height: 0 };

export function FieldsPanel({ page, data, update, upload, errors }: {
  errors: readonly ValidationError[];
  page: Page; data: PortfolioContent; update: (next: PortfolioContent) => void;
  upload: (file: File, done: Change) => void;
}) {
  const problems = new Map(errors.map(error => [error.path, error.message]));
  function fields(schema: Fields, values: RecordValue, change: Change, parent = "") {
    return Object.entries(schema).map(([key, kind]) => {
      const value = values[key];
      function set(next: unknown) {
        const updated = { ...values, [key]: next };
        if (next === undefined || (next === "" && ["date", "optional"].includes(kind))) delete updated[key];
        change(updated);
      }
      const path = parent ? parent + "." + key : key;
      const problem = problems.get(path);
      return <div key={key} data-field={path}>
        {control(kind, key, value, set, path)}
        {problem && <small className={s.problem} id={"error-" + path}>{problem}</small>}
      </div>;
    });
  }

  function collection(label: string, rows: RecordValue[], schema: Fields, add: (() => RecordValue) | null, change: Change, parent: string) {
    const gallery = schema === imageFields;
    const Heading = schema === skill || gallery ? "h3" : "h2";
    return <>
      <header><Heading>{title(label)} ({rows.length})</Heading>
        {add && <button onClick={() => change([...rows, add()])}>+ Add {label}</button>}
      </header>
      {rows.map((row, i) => {
        const replace = (value: unknown) => change(rows.map((r, j) => i === j ? value : r));
        function move(delta: number) {
          const copy = [...rows];
          copy.splice(i, 1);
          copy.splice(i + delta, 0, row);
          change(copy);
        }
        return <fieldset key={String(row.id ?? (row.src || i))}>
          <header><strong>{String(row.title || row.name || row.label || (add ? label + " " + (i + 1) : row.id))}</strong>
            <button disabled={!i} aria-label="Move up" onClick={() => move(-1)}>↑</button>
            <button disabled={i === rows.length - 1} aria-label="Move down" onClick={() => move(1)}>↓</button>
            {add && <button onClick={() => confirmRemove() && change(rows.filter((_, j) => i !== j))}>Delete</button>}
          </header>
          {gallery ? asset(row, replace, false) : fields(schema, row, replace, parent + "[" + i + "]")}
          {schema === group && row.visible === true &&
            !(row.skills as RecordValue[]).some(child => child.visible) &&
            <p role="status">This group stays hidden until it has a visible skill.</p>}
        </fieldset>;
      })}
    </>;
  }

  function asset(value: RecordValue | undefined, set: Change, pdf: boolean) {
    const src = String(value?.src ?? "");
    return <>
      {src && (pdf ? <a target="_blank" rel="noreferrer" href={"/media/" + src}>Preview CV ↗</a> :
        <><img src={"/media/" + src} alt={String(value?.alt ?? "")} />
        <small>{String(value?.width)} × {String(value?.height)}</small>
        <label>Image description<input value={String(value?.alt ?? "")}
          onChange={e => set({ ...value, alt: e.target.value })} /></label></>)}
      <label>{pdf ? "PDF" : "JPEG, PNG or WebP"} · 8 MB max
        <input type="file" accept={pdf ? "application/pdf" : "image/jpeg,image/png,image/webp"}
          onChange={e => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) upload(file, result => set(pdf ? (result as RecordValue).src :
              { ...result as RecordValue, alt: value?.alt ?? "" }));
          }} />
      </label>
    </>;
  }
  const imageFields: Fields = {};
  function control(kind: Kind, key: string, value: unknown, set: Change, path = key): ReactNode {
    const label = title(key);
    const invalid = problems.has(path)
      ? { "aria-invalid": true, "aria-describedby": "error-" + path } as const : {};
    const row = value as RecordValue;
    if (kind === "skills") return collection("skill", value as RecordValue[], skill, () => ({...item(), name:"", example:""}), set, path);
    if (kind === "gallery") return collection("image", value as RecordValue[], imageFields, () => ({ ...empty }), set, path);
    if (kind === "flag") return <label className={s.check}>{label}
      <input type="checkbox" checked={!!value} onChange={e => set(e.target.checked)} /></label>;
    if (kind === "mode" || kind === "type") return <label>{label}
      <select value={String(value)} onChange={e => set(e.target.value)}>
        {(kind === "mode" ? ["system","light","dark"] : ["education","experience"]).map(v =>
          <option key={v} value={v}>{title(v)}</option>)}
      </select></label>;
    if (kind === "pdf" || kind === "image" || kind === "pair" || kind === "portrait" || kind === "seo") {
      const required = key === "photo" || key === "light" || (key === "sketch" && page === "Media");
      const schema: Fields = kind === "portrait" ? { photo: "image", sketch: "pair" } :
        kind === "pair" ? { light: "image", dark: "image" } : seo;
      return <fieldset><legend>{label}</legend>
        {kind === "image" || kind === "pdf" ? asset(kind === "pdf" ? { src: value } : row, set, kind === "pdf")
          : fields(schema, row ?? {}, set, path)}
        {!!value && !required && <button onClick={() => confirmRemove() && set(undefined)}>Remove {label}</button>}
      </fieldset>;
    }
    if (kind === "list") return <label>{label} · one per line
      <textarea value={(value as string[]).join("\n")} onChange={e => set(e.target.value ? e.target.value.split("\n") : [])} />
    </label>;
    if (kind === "long") return <label>{label}{key === "example" && " (required)"}<textarea {...invalid} required={!schemaOptional(key)} rows={4} value={String(value ?? "")}
      onChange={e => set(e.target.value || (schemaOptional(key) ? undefined : ""))} /></label>;
    return <label>{label}<input {...invalid} required={kind === "text"} type={kind === "color" ? "color" : kind === "duration" ? "number" : "text"}
      placeholder={kind === "date" ? "YYYY, YYYY-MM or YYYY-MM-DD" : undefined}
      value={String(value ?? "")} onChange={e => set(kind === "duration" ? Number(e.target.value) : e.target.value)} /></label>;
  }
  function schemaOptional(key: string) {
    return key === "about" || (page === "My Journey" && key === "description");
  }

  const root = data as unknown as RecordValue;
  const change: Change = value => update(value as PortfolioContent);
  const list = (key: string, label: string, schema: Fields, add: (() => RecordValue) | null) =>
    collection(label, root[key] as RecordValue[], schema, add, value => change({ ...data, [key]: value }), key);
  const nested = (key: string, schema: Fields) =>
    fields(schema, root[key] as RecordValue, value => change({ ...data, [key]: value }), key);
  const schema = (o: object, kind: Kind): Fields => Object.fromEntries(Object.keys(o).map(k => [k, kind]));
  const sectionId = target[page];
  const index = data.sections.findIndex(x => x.id === sectionId);
  const show = index >= 0 && !["Profile","Media"].includes(page) &&
    control("flag", "sectionEnabled", data.sections[index].visible, visible =>
      change({ ...data, sections: data.sections.map((x, i) => index === i ? { ...x, visible } : x) }));
  switch (page) {
    case "Profile": return <>
      {fields({ name:"text", initials:"text", status:"optional" }, root, change)}
      {data.headline.map((part, i) => <label key={i} data-field={`headline[${i}]`}>Headline {i + 1}
        <input value={part} onChange={e => change({ ...data, headline: data.headline.map((v,j) => j === i ? e.target.value : v) })} />
      </label>)}
      {fields({ roles:"list", about:"long", interests:"list" }, root, change)}
    </>;
    case "Projects": return <>{show}{list("projects","project",project,() => ({ ...item(), slug:"", title:"", summary:"",
      description:"", role:"", problem:"", solution:"", technologies:[], featured:false, gallery:[] }))}</>;
    case "Skills": return <>{show}
      <p>Shelf artwork follows the group title and visible skills automatically.</p>
      {list("skills","group",group,() => ({ ...item(), title:"", skills:[] }))}
    </>;
    case "My Journey": return <>{show}{list("journey","entry",journey,() => ({ ...item(), type:"education", title:"", place:"", current:false }))}</>;
    case "Certificates": return <>{show}{list("certifications","certificate",cert,() => ({ ...item(), title:"", issuer:"" }))}</>;
    case "Contact": return <>{show}{fields({email:"optional"},root,change)}
      {list("socialLinks","link",social,() => ({ ...item(), platform:"", label:"", url:"" }))}</>;
    case "Media": return <>{fields({cv:"pdf",portrait:"portrait"},root,change)}
      {nested("illustrations",{desk:"pair",bridge:"pair",envelope:"pair"})}</>;
    case "Sections": return <>
      {list("sections","sections",section,null)}
      {(["home","work","about","skills","journey","certifications","contact"] as const).filter(id =>
        !data.sections.some(x => x.id === id)).map(id => <button key={id} onClick={() =>
          change({...data, sections:[...data.sections,{id, title:"", navigationLabel:"", visible:false, showInNavigation:true}]})}>Add {id}</button>)}
    </>;
    case "Labels": return nested("labels",schema(data.labels,"text"));
    case "SEO & footer": return <>{nested("seo",seo)}<h2>Footer</h2>{nested("footer",schema(data.footer,"flag"))}</>;
    case "Appearance": return <>
      {fields({defaultMode:"mode"},data.theme as unknown as RecordValue, theme => change({...data,theme}), "theme")}
      {(["light","dark"] as const).map(mode => <fieldset key={mode}><legend>{title(mode)}</legend>
        {fields(schema(data.theme[mode],"color"),data.theme[mode] as unknown as RecordValue,
          colors => change({...data,theme:{...data.theme,[mode]:colors}}), "theme." + mode)}
        {themeContrast(data.theme[mode]).filter(x => !x.passes).map(x =>
          <small key={x.foreground+x.background}>Low contrast for {x.foreground} on {x.background}</small>)}
      </fieldset>)}
      <h2>Animations</h2>{nested("animations",{...schema(data.animations,"flag"),durationMs:"duration"})}
    </>;
  }
}
