import { createServer, type IncomingMessage } from "node:http";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { mkdtemp, readFile, realpath, writeFile, unlink } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { tmpdir } from "node:os";
import { isMediaPath } from "../lib/media/paths.ts";
import { createStore, Problem } from "./store.mts";

const random = () => randomBytes(32).toString("base64url");
const same = (a: string, b: string) => !!a && a.length === b.length &&
  /^[\w-]+$/.test(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b));
const mime: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".woff2": "font/woff2", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg",
  ".webp": "image/webp", ".gif": "image/gif", ".avif": "image/avif", ".svg": "image/svg+xml",
  ".pdf": "application/pdf", ".txt": "text/plain",
};

async function body(req: IncomingMessage, limit: number) {
  const parts: Buffer[] = [];
  let size = 0;
  for await (const part of req) {
    if ((size += part.length) > limit) throw new Problem(413, "Request too large.");
    parts.push(part);
  }
  return Buffer.concat(parts);
}

export function editor(root: string, issue: (code: string) => Promise<void>, lifetime = 1800) {
  let code = random(), session = "", expires = 0;
  const store = createStore(root);
  const ready = issue(code);
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "same-origin");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'; object-src 'none'");
    const json = (value: unknown) => {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify(value));
    };
    try {
      await ready;
      const host = "127.0.0.1:" + req.socket.localPort;
      const post = req.method === "POST";
      const path = (req.url ?? "").split("?")[0];
      if (req.headers.host !== host || (req.headers.origin && req.headers.origin !== "http://" + host) ||
          (post && req.headers.origin !== "http://" + host) || (!post && req.method !== "GET"))
        throw new Problem(403, "Invalid request origin or method.");
      if (post && path === "/session") {
        const token = new URLSearchParams((await body(req, 512)).toString()).get("code") ?? "";
        if (!same(code, token)) throw new Problem(403, "Invalid or used code. Return to sign-in and try again.");
        code = random();
        await issue(code);
        session = random();
        expires = Date.now() + lifetime * 1000;
        res.writeHead(303, { Location: "/", "Set-Cookie": "hp_owner=" + session +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" + lifetime });
        return res.end();
      }
      const cookie = req.headers.cookie?.match(/(?:^|; *)hp_owner=([^;]+)/)?.[1] ?? "";
      const authorized = () => same(session, cookie) && Date.now() < expires;
      if (!authorized()) {
        if (!post && path === "/") {
          res.setHeader("Content-Type", mime[".html"]);
          return res.end(await readFile(join(import.meta.dirname, "login.html")));
        }
        throw new Problem(401, "Session expired. Sign in in another tab, then retry here.");
      }
      if (post) {
        if (req.headers["x-editor"] !== "local") throw new Problem(403, "Missing editor header.");
        if (path === "/logout") {
          session = "";
          store.staged.clear();
          res.setHeader("Set-Cookie", "hp_owner=; Max-Age=0; HttpOnly; SameSite=Strict; Path=/");
          return json({});
        }
        if (path === "/discard") { store.staged.clear(); return json({}); }
        const bytes = await body(req, path === "/upload" ? 8388608 : 2097152);
        if (!authorized()) throw new Problem(401, "Sign in again.");
        if (path === "/upload") return json(await store.upload(bytes, req.headers["content-type"] ?? ""));
        if (path === "/save") {
          const input = JSON.parse(bytes.toString());
          return json(await store.save(input?.content, input?.version));
        }
        throw new Problem(404, "Unknown operation.");
      }
      if (path === "/access") return json({ remaining: expires - Date.now() });
      if (path === "/content") return json(await store.load());
      const media = path.startsWith("/media/");
      const name = media ? path.slice(7) : path === "/" || path === "/preview/" ? path.slice(1) + "index.html" : path.slice(1);
      const ext = extname(name).toLowerCase();
      if (!mime[ext] || (media ? !(isMediaPath(name,"image") || isMediaPath(name,"pdf")) :
        !/^(?:_next\/static\/[\w./-]+|(?:preview\/)?index\.html)$/.test(name)) || name.includes(".."))
        throw new Problem(404, "Missing file.");
      const base = media ? join(root, "public/media") : join(import.meta.dirname, "out");
      const staged = media && store.staged.get(name);
      const file = resolve(base, name);
      if (!file.startsWith(base + sep) || (!staged && await realpath(file).catch(() => "") !== file))
        throw new Problem(404, "Missing file.");
      if (media) res.setHeader("Content-Security-Policy", ext === ".pdf" ? "default-src 'none'; object-src 'self'; frame-ancestors 'none'" : "default-src 'none'; sandbox");
      res.setHeader("Content-Type", mime[ext]);
      res.end(staged || await readFile(file));
    } catch (e) {
      res.statusCode = e instanceof Problem ? e.status : e instanceof SyntaxError ? 400 : 500;
      json({ error: e instanceof Problem ? e.message : "Could not complete the request. Check the local files." });
    }
  });
  return server;
}

if (import.meta.main) {
  const folder = await mkdtemp(join(tmpdir(), "portfolio-owner-"));
  const key = join(folder, "code.txt");
  const server = editor(resolve(import.meta.dirname, ".."), code => writeFile(key, code, { mode: 0o600 }));
  server.listen(4317, "127.0.0.1", () => console.log("Open http://127.0.0.1:4317/\nPrivate one-time code file", key));
  for (const signal of ["SIGINT", "SIGTERM"]) process.once(signal, async () => {
    server.close();
    await unlink(key).catch(() => {});
  });
}
