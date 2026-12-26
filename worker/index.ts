import { Buffer } from "node:buffer";
import { deny, Failure, github, type Transport, type Upload } from "./github.ts";
import { isMediaPath } from "../lib/media/paths.ts";

interface Storage {
  get<T>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  deleteAll(): Promise<void>;
  setAlarm(at: number): Promise<void>;
}
interface Env {
  ADMIN_ORIGIN: string;
  GITHUB_CLIENT_ID: string;
  GITHUB_CLIENT_SECRET: string;
  ALLOW_WRITES?: string;
  ASSETS: { fetch(request: Request): Promise<Response> };
  OWNER: { getByName(name: string): { fetch(request: Request): Promise<Response> } };
  IMAGES?: {
    info(stream: ReadableStream): Promise<{ format: string; width?: number; height?: number }>;
    input(stream: ReadableStream): { output(opts: object): Promise<{ image(): ReadableStream }> };
  };
}

type Session = { id: string; csrf: string; token: string; until: number };
const random = () => Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
const cookie = (name: string, value: string, seconds: number) =>
  "__Host-" + name + "=" + value + "; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=" + seconds;
const readCookie = (req: Request, name: string) => req.headers.get("Cookie")?.split(/; */)
  .find(v => v.startsWith("__Host-" + name + "="))?.split("=")[1];
const json = Response.json.bind(Response);
const max = 8388608;
const chunk = 96000;

async function limited(req: Request, size: number) {
  const reader = req.body?.getReader();
  if (!reader) deny(400, "Empty request.");
  const parts = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if ((total += value.length) > size) {
      await reader.cancel();
      deny(413, "File too large.");
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}

async function upload(req: Request, images: Env["IMAGES"]) {
  const type = req.headers.get("Content-Type") ?? "";
  const data = await limited(req, max);
  if (type === "application/pdf") {
    if (data.subarray(0, 5).toString() !== "%PDF-" || !data.subarray(-1024).includes("%%EOF"))
      deny(422, "Invalid PDF.");
    return { src: crypto.randomUUID() + ".pdf", bytes: data };
  }
  if (!images || !["image/jpeg", "image/webp", "image/png"].includes(type))
    deny(415, "Select a JPEG, PNG or WebP image.");
  try {
    const info = await images.info(new Response(data).body!);
    if (info.format !== type || !info.width || !info.height || info.width * info.height > 25000000)
      deny(422, "Invalid image.");
    const result = await images.input(new Response(data).body!).output({ format: "image/webp", quality: 92 });
    const bytes = Buffer.from(await new Response(result.image()).arrayBuffer());
    const { width, height } = await images.info(new Response(bytes).body!);
    if (!width || !height || bytes.length > max) deny(422, "Invalid image size.");
    return { src: crypto.randomUUID() + ".webp", width, height, bytes };
  } catch {
    deny(422, "Image processing failed. Check the Images binding, format and size.");
  }
}

async function login(env: Env) {
  const state = random(), verifier = random();
  const params = new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID, redirect_uri: env.ADMIN_ORIGIN + "/auth/callback",
    state, code_challenge_method: "S256", allow_signup: "false",
    code_challenge: Buffer.from(await crypto.subtle.digest("SHA-256", Buffer.from(verifier))).toString("base64url"),
  });
  return new Response(null, { status: 302, headers: {
    Location: "https://github.com/login/oauth/authorize?" + params,
    "Set-Cookie": cookie("flow", [state, verifier, Date.now()].join("."), 600),
  } });
}

async function authorize(req: Request, env: Env, send: Transport) {
  const query = new URL(req.url).searchParams;
  const [state, verifier, start] = (readCookie(req, "flow") ?? "").split(".");
  const age = Date.now() - Number(start);
  const code = query.get("code");
  if (!code || !state || state !== query.get("state") || !verifier || !(age >= 0 && age < 600000))
    deny(403, "Sign-in expired. Return to the dashboard and start again.");
  const response = await send("https://github.com/login/oauth/access_token", {
    method: "POST", redirect: "manual", headers: { Accept: "application/json" },
    body: new URLSearchParams({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET,
      redirect_uri: env.ADMIN_ORIGIN + "/auth/callback", code, code_verifier: verifier }),
  });
  if (!response.ok) deny(403, "GitHub sign-in failed.");
  const { access_token: token } = await response.json();
  if (typeof token !== "string" || !token) deny(403, "GitHub rejected sign-in.");
  await github(token, send).verify();
  return { id: random(), csrf: random(), token, until: Date.now() + 1800000 };
}

// A single owner session. Github credentials and staged bytes never enter static assets.
export class Owner {
  private store: Storage;
  private env: Env;
  private send: Transport;
  constructor(ctx: { storage: Storage }, env: Env, send: Transport = fetch) {
    this.store = ctx.storage;
    this.env = env;
    this.send = send;
  }

  async alarm() {
    const session = await this.store.get<Session>("session");
    if (!session || session.until <= Date.now()) await this.store.deleteAll();
    else await this.store.setAlarm(session.until);
  }

  async staged(prefix: string, src: string): Promise<Upload | undefined> {
    const meta = await this.store.get<{ length: number; width?: number; height?: number }>(prefix + src);
    if (!meta) return;
    const bytes = new Uint8Array(meta.length);
    for (let i = 0; i < bytes.length; i += chunk) {
      const part = await this.store.get<Uint8Array>(prefix + src + ":" + i);
      if (!part) deny(422, "Upload expired. Select it again.");
      bytes.set(part, i);
    }
    return { ...meta, bytes };
  }

  async fetch(req: Request) {
    try { return await this.handle(req); } catch (e) { return problem(e); }
  }

  private async handle(req: Request) {
    const env = this.env;
    const { pathname: path, searchParams } = new URL(req.url);
    const post = req.method === "POST";
    if (!post && path === "/auth/callback") {
      const session = await authorize(req, env, this.send);
      await this.store.deleteAll();
      await this.store.setAlarm(session.until);
      await this.store.put("session", session);
      const headers = new Headers({ Location: "/" });
      headers.append("Set-Cookie", cookie("flow", "", 0));
      headers.append("Set-Cookie", cookie("owner", session.id, 1800));
      return new Response(null, { status: 303, headers });
    }
    const session = await this.store.get<Session>("session");
    if (!session || readCookie(req, "owner") !== session.id || Date.now() >= session.until) {
      if (!post && path === "/") return new Response(
        '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<title>Portfolio sign-in</title><style>body{color-scheme:light dark;background:Canvas;color:CanvasText;font:16px system-ui;display:grid;place-content:center;height:95vh}a{background:CanvasText;color:Canvas;padding:1rem 2rem;border-radius:1rem;text-decoration:none}</style>' +
        '<main><p>PORTFOLIO / OWNER</p><h1>Sign in</h1><br><a href="/auth/login">Continue with GitHub →</a></main></html>',
        { headers: { "Content-Type": "text/html; charset=utf-8" } });
      deny(401, "Sign in again to continue.");
    }
    const canWrite = env.ALLOW_WRITES === "true";
    const git = github(session.token, this.send);
    const prefix = "files:" + session.id + ":";
    if (post) {
      if (req.headers.get("Origin") !== env.ADMIN_ORIGIN || req.headers.get("X-Editor") !== session.csrf)
        deny(403, "Resume the editor and try again.");
      if (path === "/logout") {
        await this.store.deleteAll();
        return Response.json({}, { headers: { "Set-Cookie": cookie("owner", "", 0) } });
      }
      if (!canWrite) deny(403, "GitHub writes are disabled.");
      if (path === "/upload") {
        const { bytes, ...asset } = await upload(req, env.IMAGES);
        const total = (await this.store.get<number>(prefix + "size") ?? 0) + bytes.length;
        if (total > max) deny(413, "Save or discard staged files first. Limit 8 MB.");
        await this.store.put(prefix + "size", total);
        for (let i = 0; i < bytes.length; i += chunk)
          await this.store.put(prefix + asset.src + ":" + i, new Uint8Array(bytes.subarray(i, i + chunk)));
        await this.store.put(prefix + asset.src, { ...asset, length: bytes.length });
        return json(asset);
      }
      if (path === "/save" || path === "/discard") {
        const result = path === "/save" ? await git.publish(JSON.parse((await limited(req, 2097152)).toString()),
          src => this.staged(prefix, src)) : {};
        if ((await this.store.get<Session>("session"))?.id === session.id) {
          await this.store.deleteAll();
          await this.store.put("session", session);
          await this.store.setAlarm(session.until);
        }
        return json(result);
      }
      deny(404, "Unknown operation.");
    }
    if (path === "/access") return json({ remaining: session.until - Date.now(), csrf: session.csrf });
    if (path === "/content") return json({ ...await git.load(), remote: true, canWrite });
    if (path === "/release") return json(await git.release(searchParams.get("head") ?? ""));
    if (path.startsWith("/media/")) {
      const src = path.slice(7);
      if (!isMediaPath(src, "image") && !isMediaPath(src, "pdf")) deny(404, "Invalid file.");
      const staged = await this.staged(prefix, src);
      const type = src.endsWith(".pdf") ? "application/pdf" : "image/webp";
      return staged ? new Response(new Uint8Array(staged.bytes), { headers: { "Content-Type": type } }) : git.media(src);
    }
    if (path === "/" || path === "/preview/" || path.startsWith("/_next/static/"))
      return new Response(null, { status: 204 });
    deny(404, "Unknown path.");
  }
}

async function route(req: Request, env: Env) {
  const url = new URL(req.url);
  if (!env.GITHUB_CLIENT_SECRET || !env.GITHUB_CLIENT_ID || url.origin !== env.ADMIN_ORIGIN ||
      url.protocol !== "https:") deny(503, "Owner access is not configured.");
  if (req.method !== "GET" && req.method !== "POST") deny(405, "Unsupported method.");
  if (req.method === "POST" && req.headers.get("Origin") !== env.ADMIN_ORIGIN)
    deny(403, "Invalid origin.");
  if (url.pathname === "/auth/login" && req.method === "GET") return login(env);
  const response = await env.OWNER.getByName("owner").fetch(req);
  if (response.status === 204) return env.ASSETS.fetch(req);
  return response;
}

export default {
  async fetch(req: Request, env: Env) {
    let result: Response;
    try {
      result = await route(req, env);
    } catch (e) {
      result = problem(e);
    }
    const response = new Response(result.body, result);
    const headers = response.headers;
    headers.set("Cache-Control", "private, no-store");
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "same-origin");
    headers.set("X-Robots-Tag", "noindex, nofollow");
    headers.set("Content-Security-Policy", new URL(req.url).pathname.startsWith("/media/") ?
      "default-src 'none'; frame-ancestors 'none'; object-src 'self'" :
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'");
    return response;
  },
};

function problem(e: unknown) {
  return Response.json({ error: e instanceof Failure ? e.message : "Request failed. Check GitHub before retrying a save." },
    { status: e instanceof Failure ? e.status : e instanceof SyntaxError ? 400 : 502 });
}
