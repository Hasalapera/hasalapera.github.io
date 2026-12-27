import { Buffer } from "node:buffer";
import { validatePortfolioContent } from "../lib/content/validate.ts";
import { collectMediaReferences } from "../lib/media/references.ts";
import { isMediaPath } from "../lib/media/paths.ts";

export const repo = "Hasalapera/hasalapera.github.io";
const base = "/repos/" + repo;
const file = "content/portfolio.json";
const sha = /^[a-f0-9]{40}$/;
export const ownerId = 167463768;
export class Failure extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
export function deny(status: number, message: string): never {
  throw new Failure(status, message);
}
export type Upload = { bytes: Uint8Array; width?: number; height?: number };
export type Transport = (url: string, init: RequestInit) => Promise<Response>;

// GraphQL errors can echo mutation variables. Return only known categories.
function commitFailure(error: unknown, response: Response): never {
  const { type, message, extensions } = (error ?? {}) as {
    type?: string; message?: string; extensions?: { code?: string };
  };
  const code = type || extensions?.code;
  const reason = typeof message === "string" ? message : "";
  const id = response.headers.get("x-github-request-id");
  const reference = id && /^[0-9A-F:]{8,80}$/i.test(id) ? " GitHub request ID " + id : "";
  function fail(status: number, text: string): never {
    deny(status, text + " Your draft is intact." + reference);
  }
  if (code === "STALE_DATA" || /expected head|expectedHeadOid|head oid|head has changed/i.test(reason))
    fail(409, "GitHub main changed. Download the draft before merging edits.");
  if (/protected branch|repository rule|required status|pull request is required/i.test(reason))
    fail(409, "GitHub branch rules blocked the commit to main.");
  if (/email.*(private|verified)|verified email/i.test(reason))
    fail(422, "GitHub rejected the commit email. Check the account email settings.");
  if (code === "RATE_LIMITED" || /rate limit/i.test(reason))
    fail(429, "GitHub rate limit reached. Wait before retrying.");
  if (code === "FORBIDDEN" || /resource not accessible|permission denied/i.test(reason))
    fail(403, "GitHub denied commit access. Check the signed-in account and App authorization.");
  if (code === "NOT_FOUND" || /could not resolve to a (repository|ref)/i.test(reason))
    fail(409, "GitHub could not resolve the repository or main branch for this session.");
  if (/base64|filechanges|file addition/i.test(reason))
    fail(422, "GitHub rejected the file data in the commit.");
  if (code === "UNPROCESSABLE" || code === "VALIDATION_FAILED" || code === "BAD_USER_INPUT")
    fail(422, "GitHub rejected the commit input (" + code + ").");
  if (extensions?.code === "variableMismatch" || /variable .*invalid value|field .*doesn't exist/i.test(reason))
    fail(502, "GitHub rejected the editor's GraphQL request format.");
  return fail(502, "GitHub did not confirm the commit. Check main before retrying.");
}

export function github(token: string, send: Transport = fetch) {
  async function api(path: string, body?: object, raw = false) {
    const response = await send("https://api.github.com" + path, {
      method: body ? "POST" : "GET", redirect: "manual", cache: "no-store",
      headers: {
        "User-Agent": "Hasala-Portfolio-Editor", Authorization: "Bearer " + token,
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "Content-Type": "application/json",
      },
      body: body && JSON.stringify(body),
    });
    if (response.status === 401) deny(401, "GitHub sign-in expired. Sign in again.");
    if (response.status === 403) deny(403, "Check GitHub App permissions and rate limits.");
    if (!response.ok) deny(502, "GitHub request failed. Check app installation and repository access.");
    return response;
  }

  async function verify() {
    const user = await (await api("/user")).json();
    if (user.id !== ownerId) deny(403, "Only the portfolio owner may sign in.");
    const target = await (await api(base)).json();
    if (target.id !== 1508629820 || target.owner?.id !== ownerId || target.full_name !== repo ||
        target.default_branch !== "main") deny(403, "Unexpected repository or branch.");
  }

  async function load() {
    const head = await (await api(base + "/commits/main")).json();
    if (!sha.test(head.sha)) deny(502, "Invalid branch version.");
    const record = await (await api(base + "/contents/" + file + "?ref=" + head.sha)).json();
    if (record.type !== "file" || record.path !== file || record.encoding !== "base64" || !sha.test(record.sha))
      deny(502, "Invalid repository content.");
    const parsed = validatePortfolioContent(JSON.parse(Buffer.from(record.content, "base64").toString("utf8")));
    if (!parsed.success) deny(422, "Repository content failed validation.");
    return { content: parsed.data, version: record.sha as string, head: head.sha as string,
      saved: head.commit.committer.date as string };
  }

  async function media(src: string) {
    if (!isMediaPath(src, "image") && !isMediaPath(src, "pdf")) deny(404, "Unknown asset.");
    return api(base + "/contents/public/media/" + src + "?ref=main", undefined, true);
  }

  async function publish(input: { version?: string; head?: string; content?: unknown },
    staged: (name: string) => Promise<Upload | undefined>) {
    const parsed = validatePortfolioContent(input?.content);
    if (!parsed.success) deny(422, parsed.errors.map(e => e.path + " " + e.message).join("\n"));
    await verify();
    const current = await load();
    if (input.version !== current.version || input.head !== current.head)
      deny(409, "GitHub changed. Download your draft before reloading and merging edits.");
    const existing = new Map(collectMediaReferences(current.content).map(r => [r.src, r.image]));
    const additions: { path: string; contents: string }[] = [];
    const uploads = new Map<string, Upload>();
    let bytes = 0;
    for (const { src, image } of collectMediaReferences(parsed.data)) {
      if (!existing.has(src) && !uploads.has(src)) {
        if (!/^[a-f0-9-]{36}\.(webp|pdf)$/.test(src)) deny(422, "Use an approved upload.");
        const asset = await staged(src);
        if (!asset) deny(422, "Upload missing or expired. Select the file again.");
        bytes += asset.bytes.length;
        if (bytes > 8 * 1024 * 1024) deny(413, "Save up to 8 MB of new media at a time.");
        uploads.set(src, asset);
        additions.push({ path: "public/media/" + src, contents: Buffer.from(asset.bytes).toString("base64") });
      }
      const size = existing.get(src) ?? uploads.get(src);
      if (image && (size?.width !== image.width || size?.height !== image.height))
        deny(422, "Media dimensions do not match.");
    }
    const json = Buffer.from(JSON.stringify(parsed.data, null, 2) + "\n");
    if (json.length > 950000) deny(413, "Portfolio JSON exceeds the editor limit.");
    additions.push({ path: file, contents: json.toString("base64") });
    const response = await api("/graphql", {
      query: `mutation Publish($input: CreateCommitOnBranchInput!) {
        createCommitOnBranch(input:$input) { commit { oid committedDate } }
      }`,
      variables: { input: { branch: { repositoryNameWithOwner: repo, branchName: "main" },
        expectedHeadOid: current.head, message: { headline: "Update portfolio content" },
        fileChanges: { additions } } },
    });
    const result = await response.json();
    const commit = result.data?.createCommitOnBranch?.commit;
    if (!commit || !sha.test(commit.oid))
      commitFailure(result.errors?.[0], response);
    // Git's blob identifier lets the next edit use the exact committed file version.
    const blob = Buffer.concat([Buffer.from("blob " + json.length + "\0"), json]);
    const version = Buffer.from(await crypto.subtle.digest("SHA-1", blob)).toString("hex");
    return { version, head: commit.oid, saved: commit.committedDate };
  }

  async function release(head: string) {
    if (!sha.test(head)) deny(400, "Expected a commit ID.");
    const list = await (await api(base + "/deployments?environment=github-pages&per_page=10")).json();
    let live: { sha: string; date: string } | undefined;
    let state = "unreleased";
    let logs = "https://github.com/" + repo + "/actions";
    for (const deployment of list) {
      if (!Number.isSafeInteger(deployment.id) || !sha.test(deployment.sha)) continue;
      const statuses = await (await api(base + "/deployments/" + deployment.id + "/statuses?per_page=1")).json();
      const latest = statuses[0];
      if (!latest) continue;
      if (!live && latest.state === "success") live = { sha: deployment.sha, date: latest.created_at };
      if (deployment.sha === head && state === "unreleased") {
        state = latest.state;
        if (latest.log_url?.startsWith(logs + "/runs/")) logs = latest.log_url;
      }
      if (live && state !== "unreleased") break;
    }
    if (live?.sha !== head && state !== "failure" && state !== "error") {
      const runs = await (await api(base + "/actions/runs?head_sha=" + head + "&per_page=20")).json();
      const run = runs.workflow_runs?.find((r: {path: string}) => r.path === ".github/workflows/pages.yml");
      if (run && Number.isSafeInteger(run.id)) {
        logs = "https://github.com/" + repo + "/actions/runs/" + run.id;
        if (["failure","cancelled","timed_out"].includes(run.conclusion)) state = "failure";
        else if (run.status !== "completed") state = "pending";
      }
    }
    return { live, state: live?.sha === head ? "live" : state === "success" ? "superseded" : state, logs };
  }

  return { verify, load, media, publish, release };
}
