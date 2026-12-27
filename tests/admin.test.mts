import assert from "node:assert/strict";
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { test, type TestContext } from "node:test";
import { editor } from "../admin/server.mts";
import { createStore } from "../admin/store.mts";

async function workspace(t: TestContext) {
  const cache = join(import.meta.dirname, "../.cache");
  await mkdir(cache, { recursive: true });
  const root = await mkdtemp(join(cache, "owner-test-"));
  t.after(() => rm(root, { recursive: true, force: true }));
  await cp(join(import.meta.dirname, "../content"), join(root, "content"), { recursive: true });
  await mkdir(join(root, "public/media"), { recursive: true });
  return root;
}

test("local saves validate content, reject stale versions and preserve newer edits", async t => {
  const root = await workspace(t);
  const api = createStore(root);
  const snapshot = await api.load();
  await assert.rejects(api.save({ ...snapshot.content, email: "invalid" }, snapshot.version), { status: 422 });
  const file = join(root, "content/portfolio.json");
  await writeFile(file, JSON.stringify({ ...snapshot.content, name: "New version" }));
  await assert.rejects(api.save(snapshot.content, snapshot.version), { status: 409 });
  assert.equal((await api.load()).content.name, "New version");
});

test("file validation and staging keep abandoned uploads out of public media", async t => {
  const root = await workspace(t);
  const api = createStore(root);
  const snapshot = await api.load();
  await assert.rejects(api.upload(Buffer.from("bad"), "application/pdf"), { status: 422 });
  await assert.rejects(api.upload(Buffer.from("bad"), "image/png"), { status: 422 });
  await assert.rejects(api.upload(Buffer.from("<svg/>"), "image/svg+xml"), { status: 415 });
  await assert.rejects(api.upload(Buffer.alloc(8388609), "image/png"), { status: 413 });
  const cv = Buffer.from("%PDF-1.4\nTest\n%%EOF");
  const { src } = await api.upload(cv, "application/pdf");
  const media = join(root, "public/media");
  // Validate existing references while isolating new uploads from the real site.
  await cp(join(import.meta.dirname, "../public/media"), media, { recursive: true });
  const before = (await readdir(media)).sort();
  assert.ok(!before.includes(src));
  const draft = { ...snapshot.content, cv: src };
  await assert.rejects(api.save({ ...draft, seo: { socialImage: {
    src:"missing.jpg", width:1, height:1, alt:"Missing",
  } } }, snapshot.version), { status: 422 });
  assert.deepEqual((await readdir(media)).sort(), before);
  assert.ok(api.staged.has(src));
  await api.save(draft, snapshot.version);
  assert.deepEqual(await readFile(join(media, src)), cv);
  assert.equal(api.staged.size, 0);
  assert.equal((await api.load()).content.cv, src);
});

async function local(t: TestContext, lifetime: number) {
  let code = "";
  const server = editor(await workspace(t), async next => { code = next; }, lifetime);
  await new Promise<void>((resolve, reject) => server.once("error", reject).listen(0, "127.0.0.1", resolve));
  t.after(() => { server.close(); });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const origin = "http://127.0.0.1:" + address.port;
  const post = (path: string, body: string, headers: Record<string,string> = {}) =>
    fetch(origin + path, { method: "POST", body, redirect: "manual", headers: { origin, ...headers } });
  const login = () => post("/session", "code=" + code);
  return { origin, post, login, first: code };
}

test("owner gate protects private endpoints and rejects reuse, foreign origin and logged-out requests", async t => {
  const { origin, post, login, first } = await local(t, 60);
  for (const path of ["/access", "/content", "/preview/", "/media/cv.pdf", "/_next/static/private.js"])
    assert.equal((await fetch(origin + path)).status, 401);
  assert.equal((await post("/save", "{}")).status, 401);
  assert.equal((await post("/session", "code=wrong")).status, 403);
  const result = await login();
  assert.equal(result.status, 303);
  const header = result.headers.get("set-cookie")!;
  assert.match(header, /HttpOnly; SameSite=Strict/);
  const cookie = header.split(";")[0];
  assert.equal((await post("/session", "code=" + first)).status, 403);
  assert.equal((await fetch(origin + "/content", { headers: { cookie } })).status, 200);
  const headers = { cookie, "x-editor": "local" };
  assert.equal((await post("/save", "{}", { cookie })).status, 403);
  assert.equal((await post("/save", "{}", { ...headers, origin: "https://example.org" })).status, 403);
  assert.equal((await post("/save", "{}", headers)).status, 422);
  assert.equal((await post("/logout", "", headers)).status, 200);
  assert.equal((await fetch(origin + "/content", { headers: { cookie } })).status, 401);
});

test("server enforces expiry independently of the browser", async t => {
  const { origin, login } = await local(t, 0);
  const cookie = (await login()).headers.get("set-cookie")!.split(";")[0];
  assert.equal((await fetch(origin + "/content", { headers: { cookie } })).status, 401);
});

test("restoring an earlier snapshot preserves media and checks the current revision", async t => {
  const root = await workspace(t);
  await cp(join(import.meta.dirname, "../public/media"), join(root, "public/media"), { recursive: true });
  const store = createStore(root);
  const previous = await store.load();
  const change = await store.save({ ...previous.content, name: "Temporary preview" }, previous.version);
  await assert.rejects(store.save(previous.content, previous.version), { status: 409 });
  assert.equal((await store.load()).version, change.version);
  await store.save(previous.content, change.version);
  assert.deepEqual((await store.load()).content, previous.content);
});
