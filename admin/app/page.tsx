"use client";

import { useEffect, useState } from "react";
import type { PortfolioContent } from "../../lib/content/types";
import { validatePortfolioContent } from "../../lib/content/validate";
import { resolvePage } from "../../components/sections/SectionRenderer";
import { Icon } from "../../components/shared/Icons";
import { FieldsPanel, pages, target, type Page } from "./Fields";
import { PreviewPanel } from "./PreviewPanel";
import s from "./editor.module.css";

interface Snapshot {
  version: string;
  saved: string;
  remote?: boolean;
  canWrite?: boolean;
  head?: string;
  content: PortfolioContent;
}

async function request(path: string, body?: File | string) {
  const csrf = body === undefined ? undefined : (await requestAccess()).csrf;
  const response = await fetch(path, body === undefined ? { cache: "no-store" } : {
    method: "POST", headers: { "X-Editor": csrf ?? "local" }, body,
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

async function requestAccess(): Promise<{ csrf?: string; remaining: number }> {
  return request("/access");
}

interface Release {
  live?: { sha: string; date: string };
  logs: string;
  state: string;
}

function ReleaseStatus({ head }: { head: string }) {
  const [release, set] = useState<Release>();
  const [failed, failure] = useState(false);
  const [reload, refresh] = useState(0);
  useEffect(() => {
    let active = true;
    request("/release?head=" + head).then(data => {
      if (active) { set(data); failure(false); }
    }).catch(() => { if (active) failure(true); });
    return () => { active = false; };
  }, [head, reload]);
  const broken = release?.state === "failure" || release?.state === "error";
  return <>
    <p>Source revision · <strong>{head.slice(0, 8)}</strong></p>
    <p role="status">{failed ? "Deployment status unavailable." :
      !release ? "Checking deployment…" : broken ? "Release failed. Review logs before retrying." :
      release.state === "live" ? "Live on GitHub Pages" :
      release.state === "pending" || release.state === "in_progress" ? "Deployment in progress" :
      "No matching live deployment"}</p>
    {release?.live && <p>Last successful deployment<br/>{new Date(release.live.date).toLocaleString()} · {release.live.sha.slice(0,8)}</p>}
    {release && <p><a target="_blank" rel="noreferrer" href={release.logs}>View build logs ↗</a></p>}
    {broken && <p>Keep the previous release online. Correct the draft and save a new revision for review.</p>}
    <button onClick={() => refresh(reload + 1)}>Refresh status</button>
  </>;
}

const icons = ["home","about","work","skills","journey","certifications","contact","work","skills","sun","about","work"] as const;

export default function Editor() {
  const [base, saved] = useState<Snapshot>();
  const [draft, edit] = useState<PortfolioContent>();
  const [preview, render] = useState<PortfolioContent>();
  const [page, select] = useState<Page>("Overview");
  const [dark, theme] = useState(false);
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [notice, status] = useState("");
  const [locked, protect] = useState(false);
  const [attempt, retry] = useState(0);
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(base?.content);

  function update(next: PortfolioContent) {
    edit(next);
    if (validatePortfolioContent(next).success) render(next);
    fail("");
    status("");
  }
  async function run(work: () => Promise<void>) {
    lock(true);
    fail("");
    try { await work(); }
    catch (e) { fail(e instanceof Error ? e.message : "Check the local server and retry."); }
    finally { lock(false); }
  }
  useEffect(() => {
    theme(matchMedia("(prefers-color-scheme: dark)").matches);
    void run(async () => {
      const snapshot: Snapshot = await request("/content");
      saved(snapshot);
      update(snapshot.content);
    });
  }, []);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function check() {
      try {
        const access = await requestAccess();
        if (!active) return;
        protect(false);
        clearTimeout(timer);
        timer = setTimeout(() => protect(true), access.remaining);
      } catch {
        if (active) protect(true);
      }
    }
    void check();
    window.addEventListener("pageshow", check);
    window.addEventListener("focus", check);
    const interval = setInterval(check, 15000);
    return () => {
      active = false;
      window.removeEventListener("pageshow", check);
      window.removeEventListener("focus", check);
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [attempt]);
  useEffect(() => {
    if (!dirty) return;
    function warn(e: BeforeUnloadEvent) { e.preventDefault(); e.returnValue = true; }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (locked) return <div className={s.shell}>
    <section><h2>Editor locked</h2><p>Your draft is still in this tab. Sign in again, then return here.</p>
      <p><a href="/" target="_blank" rel="noreferrer">Open sign-in ↗</a></p>
      <button onClick={() => retry(attempt + 1)}>Resume</button>
    </section>
  </div>;
  if (!base || !draft || !preview) return <p role="status">{error || "Opening editor…"}</p>;
  const readOnly = base.remote && !base.canWrite;
  const validation = validatePortfolioContent(draft);
  const order = resolvePage(preview).sections;
  const focus = target[page];
  function open(next: Page) {
    select(next);
    window.scrollTo(0, 0);
  }
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(draft, null, 2)], { type:"application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "portfolio-draft.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <div className={s.shell} data-night={dark}>
    <aside>
      <strong>{preview.name}</strong>
      <nav aria-label="Editor">
        {pages.map((name,i) => <button key={name} aria-current={page === name ? "page" : undefined}
          onClick={() => open(name)}><Icon id={icons[i]} />{name}</button>)}
      </nav>
      <button disabled={busy} onClick={() => {
        if (dirty && !confirm("Sign out and discard unsaved changes?")) return;
        void run(async () => { await request("/logout",""); edit(base.content); protect(true); setTimeout(() => location.replace("/"), 50); });
      }}>Sign out ↗</button>
    </aside>
    <main>
      <header className={s.bar}>
        <h1>{page}</h1>
        <button aria-label="Toggle editor theme" onClick={() => theme(!dark)}><Icon id={dark ? "sun" : "theme"} /></button>
        <button disabled={busy || !dirty} onClick={() => {
          if (confirm("Discard all unsaved changes and staged files?"))
            void run(async () => { if (!readOnly) await request("/discard",""); update(base.content); });
        }}>Discard</button>
        <button className={s.primary} disabled={busy || readOnly || !dirty || !validation.success} onClick={() => {
          if (!confirm(base.remote ?
            "Commit this draft and its media to public GitHub main? Hidden records will also be public. A successful build will update the live site automatically." :
            "Save to local portfolio files? Hidden records and media will also be public in a future export.")) return;
          void run(async () => {
            const result = await request("/save", JSON.stringify({ version: base.version, head: base.head, content: draft }));
            saved({ ...base, content: draft, ...result });
            status(base.remote ? "Saved to GitHub. Check deployment status in Overview." : "Saved locally. Rebuild the site to refresh its export.");
          });
        }}>{base.remote ? "Publish to GitHub" : "Save locally"}</button>
      </header>
      <div className={s.status} role="status">
        <span>{busy ? "Working…" : dirty ? "Unsaved draft" : notice || (base.remote ? "GitHub workspace" : "Local workspace")}</span>
        {dirty && <button onClick={download}>Download draft JSON</button>}
        <span>{base.remote ? readOnly ? "Read-only · Preview drafts only" : "Owner · GitHub main" : "Private editor · Publishing disconnected"}</span>
      </div>
      {error && <div role="alert" className={s.warning}>{error} <a href="/" target="_blank" rel="noreferrer">Open sign-in ↗</a></div>}
      {!validation.success && <div role="alert" className={s.warning}>
        {validation.errors.map((e,i) => <div key={i}>{e.path} — {e.message}</div>)}
      </div>}
      <div className={s.grid}>
        {page === "Overview" ? <div>
          <section><h2>Site status</h2>
            <p>{base.remote ? "Last GitHub commit" : "Last local save"}<br/><strong>{new Date(base.saved).toLocaleString()}</strong></p>
            {base.remote && base.head ? <ReleaseStatus key={base.head} head={base.head} /> :
              <p>Live release status<br/><strong>Disconnected</strong></p>}
          </section>
          <section className={s.quick}><h2>Quick actions</h2>
            <button onClick={() => open("Projects")}><Icon id="work" />Manage projects <span>→</span></button>
            <button onClick={() => open("My Journey")}><Icon id="journey" />Edit journey <span>→</span></button>
            <button onClick={() => open("Media")}><Icon id="about" />Upload CV <span>→</span></button>
          </section>
        </div> : <div className={s.form} inert={busy}>
          {focus && !order.some(x => x.id === focus) && <p>This section is hidden or has no visible content.</p>}
          <FieldsPanel page={page} data={draft} update={update}
            upload={(file, done) => void run(async () => {
              if (readOnly) throw new Error("Uploads are disabled in read-only mode.");
              if (file.size > 8388608) throw new Error("Choose a file under 8 MB.");
              done(await request("/upload", file));
              status("Staged until the next save.");
            })} />
        </div>}
        <div className={s.side}>
          <PreviewPanel content={preview} invalid={!validation.success} dark={dark} target={focus ?? "home"} />
          <section><h2>Visible sections</h2>
            <p>{order.map(x => x.title).join(" → ") || "No visible sections"}</p>
            <button onClick={() => open("Sections")}>Edit navigation →</button>
          </section>
        </div>
      </div>
    </main>
  </div>;
}
