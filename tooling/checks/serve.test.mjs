import { homeSources } from "../../apps/docs/build/home.mjs";
import { pageLinks } from "../build/discovery.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { allFiles } from "../build/build.mjs";
import { createInterface } from "node:readline";

async function preview(t, cwd = process.cwd(), nodeArgs = []) {
  const server = spawn(process.execPath, [...nodeArgs, "apps/playground/serve.mjs", "0"], { cwd, stdio: ["ignore", "pipe", "inherit"] });
  t.after(() => server.kill());
  const lines = createInterface({ input: server.stdout });
  const { value } = await lines[Symbol.asyncIterator]().next();
  const port = value.match(/localhost:(\d+)/)[1];
  return "http://127.0.0.1:" + port;
}

test("the dev server serves the Pages homepage, redirects and published routes", { timeout: 15000 }, async t => {
  const base = await preview(t);
  async function get(path) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get("cache-control"), /no-store/);
    assert.ok(response.headers.get("x-nowind-root"));
    return response.text();
  }
  const home = await get("/?via=dev");
  const { files } = homeSources(".");
  assert.equal(home, pageLinks(files["index.html"], "index.html"));
  assert.equal(await get("/index.html"), home);
  for (const path of ["/home.js", "/home.css", "/theme.css", "/theme-crimson.css", "/nowind.svg", "/sitemap.xml"]) {
    assert.ok((await get(path)).length > 0, path);
  }
  for (const path of ["/site", "/site/", "/site/index.html"]) {
    assert.match(await get(path + "?via=dev"), /location.replace\("\.\.\/" \+ location.search \+ location.hash\)/);
  }
  assert.match(await get("/site/docs/docs-home.html"), /data-home-brand href="\.\.\/\.\.\/"/);
  const search = JSON.parse(await get("/site/shared/search.json"));
  assert.ok(search.some(([title, href]) => title === "Get started" && href === "../#link"));
  for (const path of ["/brand-system/", "/design-system/", "/site/playground/", "/site/playground/night-shift/"]) {
    const redirect = await fetch(base + path.slice(0, -1) + "?via=dev", { redirect: "manual" });
    assert.equal(redirect.headers.get("location"), path + "?via=dev");
    assert.match(await get(path), /<html/);
  }
  for (const path of ["/apps/docs/index.html", "/site/build/home.html", "/site/playground/serve.mjs",
    "/packages/tools/fixtures/", "/brand-system/logo-approval.md", "/missing"]) {
    assert.equal((await fetch(base + path)).status, 404, path);
  }
});

function previewCopy(t) {
  // Exercise real editor-style replacements without ever changing a working copy.
  mkdirSync("review", { recursive: true });
  const fixture = mkdtempSync(join(process.cwd(), "review", "root-save-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  for (const file of allFiles(process.cwd())) cpSync(file, join(fixture, file));
  return fixture;
}

test("the preview follows repeated atomic saves of root files", { timeout: 30000 }, async t => {
  const fixture = previewCopy(t);
  const base = await preview(t, fixture);
  const read = async () => (await fetch(base + "/llms.txt")).text();
  assert.equal(await read(), readFileSync("llms.txt", "utf8"));
  for (const text of ["first save", "second save", "third save"]) {
    writeFileSync(join(fixture, "incoming"), text);
    renameSync(join(fixture, "incoming"), join(fixture, "llms.txt"));
    let actual;
    for (let i = 0; i < 30; i++) {
      await delay(100);
      actual = await read();
      if (actual === text) break;
    }
    assert.equal(actual, text);
  }
});

test("the nonrecursive preview follows new and replaced directories", { timeout: 30000 }, async t => {
  const fixture = previewCopy(t);
  // Exercise the Node 18 Linux fallback on hosts with native recursive watches too.
  writeFileSync(join(fixture, "nonrecursive.cjs"), `
    const fs = require("node:fs");
    const watch = fs.watch;
    fs.watch = (path, options, listener) => {
      if (options?.recursive) throw Object.assign(new Error("No recursive watch"), { code: "ERR_FEATURE_UNAVAILABLE_ON_PLATFORM" });
      return watch(path, options, listener);
    };
    require("node:module").syncBuiltinESMExports();
  `);
  const base = await preview(t, fixture, ["--require", "./nonrecursive.cjs"]);
  const url = base + "/site/shared/new-theme/styles/app.css";
  const dir = join(fixture, "apps/docs/shared/new-theme/styles");
  async function expectText(text) {
    let actual;
    for (let i = 0; i < 30; i++) {
      await delay(100);
      actual = await (await fetch(url)).text();
      if (actual === text) return;
    }
    assert.equal(actual, text);
  }
  assert.equal((await fetch(url)).status, 404);
  for (const name of ["new", "recreated"]) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "app.css"), name);
    await expectText(name);
    writeFileSync(join(fixture, "incoming"), name + " update");
    renameSync(join(fixture, "incoming"), join(dir, "app.css"));
    await expectText(name + " update");
    rmSync(dir, { recursive: true });
    await expectText("Not found");
  }
});

test("Docs audio and video support full responses, HEAD and seeking", { timeout: 15000 }, async t => {
  const base = await preview(t);
  for (const [name, type] of [["knock.wav", "audio/wav"], ["sunrise.webm", "video/webm"]]) {
    const file = readFileSync("apps/docs/shared/media/" + name);
    const url = base + "/site/shared/media/" + name;
    async function check(options, status, body, range = null) {
      const response = await fetch(url, options);
      assert.equal(response.status, status, name);
      assert.equal(response.headers.get("content-type"), type);
      assert.equal(response.headers.get("accept-ranges"), "bytes");
      assert.equal(response.headers.get("content-range"), range);
      assert.equal(response.headers.get("content-length"), String(body.length));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), options.method === "HEAD" ? Buffer.alloc(0) : body);
    }
    await check({}, 200, file);
    await check({ method: "HEAD" }, 200, file);
    const n = file.length;
    for (const [span, start, last] of [["8-15", 8, 15], ["10-", 10, n - 1], ["-16", n - 16, n - 1], ["9-" + n, 9, n - 1]]) {
      await check({ headers: { Range: "bytes=" + span } }, 206, file.subarray(start, last + 1), `bytes ${start}-${last}/${n}`);
    }
    await check({ headers: { Range: "bytes=" + n + "-" } }, 416, Buffer.alloc(0), "bytes */" + n);
    await check({ headers: { Range: "bytes=1-2,4-5" } }, 200, file);
    await check({ headers: { Range: "bytes=8-4" } }, 200, file);
    await check({ headers: { Range: "bytes=1-2", "If-Range": '"old"' } }, 200, file);
  }
});
