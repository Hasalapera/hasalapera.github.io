import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import worker, { Owner } from "../worker/index.ts";
import { github, ownerId, repo, type Transport } from "../worker/github.ts";
import { adminEntry } from "../lib/content/admin-origin.ts";

const origin = "https://editor.example.org";
const head = "a".repeat(40), version = "b".repeat(40), next = "c".repeat(40);
const original = JSON.parse(readFileSync(new URL("../content/portfolio.json", import.meta.url), "utf8"));
const snapshot = { head, version, content: { ...original, name: "Updated draft" } };

function fixture(owner = ownerId, allow = true, graphql?: unknown) {
  const commits: { branch: {branchName:string;repositoryNameWithOwner:string}; expectedHeadOid:string;
    fileChanges: {additions: {path:string;contents:string}[]} }[] = [];
  const calls: string[] = [];
  const data = new Map<string, unknown>();
  const send: Transport = async (url, init) => {
    calls.push(url);
    const path = new URL(url).pathname;
    if (path === "/login/oauth/access_token") {
      assert.ok((init.body as URLSearchParams).get("code_verifier"));
      return Response.json({ access_token: "server-only" });
    }
    assert.equal(new Headers(init.headers).get("Authorization"), "Bearer server-only");
    if (path === "/user") return Response.json({ id: owner });
    if (path === "/repos/" + repo) return Response.json({ id:1508629820, owner:{id:ownerId}, full_name:repo, default_branch:"main" });
    if (path.endsWith("/commits/main")) return Response.json({ sha:head,commit:{committer:{date:"2026-01-01"}} });
    if (path.endsWith("/contents/content/portfolio.json")) {
      assert.equal(new URL(url).searchParams.get("ref"),head);
      return Response.json({type:"file",encoding:"base64",path:"content/portfolio.json",sha:version,
        content:Buffer.from(JSON.stringify(original)).toString("base64")});
    }
    if (path === "/graphql") {
      const input = JSON.parse(String(init.body)).variables.input;
      commits.push(input);
      if (graphql) return Response.json(graphql, {headers:{"x-github-request-id":"ABCD:1234"}});
      return Response.json({ data:{createCommitOnBranch:{commit:{oid:next,committedDate:"2026-02-01"}}} });
    }
    throw Error("Unexpected GitHub call " + path);
  };
  const storage = {
    async get<T>(key:string){return data.get(key) as T | undefined;},
    async put(key:string,value:unknown){data.set(key,value);},
    async deleteAll(){data.clear();},
    async setAlarm(at:number){data.set("expiration",at);},
  };
  const env = {
    ADMIN_ORIGIN: origin, GITHUB_CLIENT_ID:"test-id", GITHUB_CLIENT_SECRET:"test-secret",
    ALLOW_WRITES: String(allow),
    ASSETS:{async fetch(){return new Response("private asset");}},
    OWNER:{getByName(){return object;}},
  };
  const object: Owner = new Owner({storage},env,send);
  let cookie = "";
  async function get(path:string, options:RequestInit={}) {
    return worker.fetch(new Request(origin+path, { ...options, headers:{cookie,...options.headers} }),env);
  }
  async function signin(bad=false) {
    const start = await get("/auth/login");
    const target = new URL(start.headers.get("location")!);
    assert.equal(target.searchParams.get("code_challenge_method"),"S256");
    cookie = start.headers.get("set-cookie")!.split(";")[0];
    const response = await get("/auth/callback?code=test&state="+(bad?"invalid":target.searchParams.get("state")));
    if (response.ok || response.status===303) {
      const headers=response.headers.getSetCookie();
      const session=headers.find(s=>s.startsWith("__Host-owner="))!;
      assert.match(session,/Secure; HttpOnly; SameSite=Lax/);
      cookie=session.split(";")[0];
    }
    return response;
  }
  const post = (path:string,csrf:string,body:string,from=origin,type="application/json") => get(path,{
    method:"POST",headers:{"X-Editor":csrf,Origin:from,"Content-Type":type},body,
  });
  return {get, post, signin, calls, commits, data, env, object};
}

test("unconfigured Worker and unauthenticated assets fail closed",async()=>{
  const f=fixture();
  assert.equal((await f.get("/content")).status,401);
  assert.equal((await f.get("/_next/static/editor.js")).status,401);
  assert.equal((await f.get("/preview/")).status,401);
  assert.match(await (await f.get("/")).text(),/Continue with GitHub/);
  f.env.GITHUB_CLIENT_SECRET="";
  assert.equal((await f.get("/")).status,503);
});

test("OAuth checks state before exchange and blocks non-owner IDs",async()=>{
  const f=fixture();
  assert.equal((await f.signin(true)).status,403);
  assert.equal(f.calls.length,0);
  const other=fixture(123);
  assert.equal((await other.signin()).status,403);
  assert.equal((await other.get("/content")).status,401);
});

test("owner session protects assets, CSRF, origin, logout and expiry",async()=>{
  const f=fixture();
  assert.equal((await f.signin()).status,303);
  const access=await (await f.get("/access")).json();
  assert.ok(access.csrf && access.remaining<=1800000);
  assert.equal(await (await f.get("/preview/")).text(),"private asset");
  const result=await f.get("/content");
  assert.equal(result.headers.get("cache-control"),"private, no-store");
  assert.doesNotMatch(await result.text(),/server-only|test-secret/);
  assert.equal((await f.post("/save","wrong","{}")).status,403);
  assert.equal((await f.post("/save",access.csrf,"{}","https://elsewhere.example")).status,403);
  assert.equal((await f.post("/logout",access.csrf,"")).status,200);
  assert.equal((await f.get("/content")).status,401);
  await f.signin();
  Object.assign(f.data.get("session") as object,{until:0});
  assert.equal((await f.get("/content")).status,401);
  await f.object.alarm();
  assert.equal(f.data.size,0);
});

test("read-only mode permits preview and prevents publication",async()=>{
  const f=fixture(ownerId,false);
  await f.signin();
  const {csrf}=await (await f.get("/access")).json();
  assert.equal((await (await f.get("/content")).json()).canWrite,false);
  assert.equal((await f.post("/save",csrf,JSON.stringify(snapshot))).status,403);
  assert.equal(f.commits.length,0);
});

test("invalid drafts and stale file or branch versions cannot reach the commit API",async()=>{
  const f=fixture();
  await f.signin();
  const {csrf}=await (await f.get("/access")).json();
  for(const key of ["head","version"])
    assert.equal((await f.post("/save",csrf,JSON.stringify({...snapshot,[key]:next}))).status,409);
  for(const cv of ["../secret.pdf","unapproved.pdf"])
    assert.equal((await f.post("/save",csrf,JSON.stringify({...snapshot,content:{...snapshot.content,cv}}))).status,422);
  assert.equal(f.commits.length,0);
});

test("commit includes only content and approved referenced uploads with expected branch head",async()=>{
  const f=fixture();
  await f.signin();
  const {csrf}=await (await f.get("/access")).json();
  assert.equal((await f.post("/upload",csrf,"invalid",origin,"application/pdf")).status,422);
  const {src}=await (await f.post("/upload",csrf,"%PDF-1.4\n%%EOF",origin,"application/pdf")).json();
  assert.ok(src.endsWith(".pdf"));
  assert.equal((await f.get("/media/"+src)).status,200);
  const input={...snapshot,content:{...snapshot.content,cv:src}};
  const result=await (await f.post("/save",csrf,JSON.stringify(input))).json();
  assert.equal(result.head,next);
  assert.equal(f.commits.length,1);
  const commit=f.commits[0];
  assert.equal(commit.expectedHeadOid,head);
  assert.deepEqual(commit.branch,{repositoryNameWithOwner:repo,branchName:"main"});
  assert.deepEqual(commit.fileChanges.additions.map(a=>a.path),["public/media/"+src,"content/portfolio.json"]);
  assert.deepEqual(JSON.parse(Buffer.from(commit.fileChanges.additions[1].contents,"base64").toString()),input.content);
});

test("publish failures distinguish GitHub errors without returning raw payloads or retrying",async()=>{
  for (const [type,reason,status,match] of [
    ["FORBIDDEN","",403,/denied commit access/],
    ["UNPROCESSABLE","expected head",409,/main changed/],
    ["FORBIDDEN","protected branch",409,/branch rules/],
    ["RATE_LIMITED","",429,/rate limit/],
    ["NOT_FOUND","",409,/could not resolve/],
    ["UNPROCESSABLE","",422,/commit input/],
    ["UNKNOWN","",502,/Check main/],
  ] as const) {
    const f=fixture(ownerId,true,{errors:[{type,message:reason+" sensitive draft text"}]});
    await f.signin();
    const {csrf}=await (await f.get("/access")).json();
    const response=await f.post("/save",csrf,JSON.stringify(snapshot));
    assert.equal(response.status,status);
    const {error}=await response.json();
    assert.match(error,match);
    assert.match(error,/ABCD:1234/);
    assert.doesNotMatch(error,/sensitive draft text/);
    assert.equal(f.commits.length,1);
  }
});

test("failed deployments preserve the earlier live revision",async()=>{
  const git=github("test",async url=>{
    if(url.includes("/deployments?"))return Response.json([{id:2,sha:next},{id:1,sha:head}]);
    return Response.json([{state:url.includes("/2/")?"failure":"success",created_at:"2026-02-01"}]);
  });
  const failed=await git.release(next);
  assert.equal(failed.state,"failure");
  assert.equal(failed.live?.sha,head);
  assert.equal((await git.release(head)).state,"live");
});

test("public admin link requires a configured clean HTTPS origin",()=>{
  assert.equal(adminEntry(),undefined);
  assert.match(adminEntry(origin)!,/href="https:\/\/editor.example.org\/"/);
  for(const bad of ["http://example.org","https://user@example.org","https://a.example/path",'https://a"b.example'])
    assert.throws(()=>adminEntry(bad));
});
