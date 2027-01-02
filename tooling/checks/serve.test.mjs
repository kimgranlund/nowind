import { homeSources } from "../../apps/docs/build/home.mjs";
import { pageLinks } from "../build/discovery.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { allFiles } from "../build/build.mjs";
import { createInterface } from "node:readline";

async function preview(t, cwd, nodeArgs) {
  return (await startPreview(t, cwd, nodeArgs)).base;
}

async function startPreview(t, cwd = process.cwd(), nodeArgs = []) {
  const server = spawn(process.execPath, [...nodeArgs, "apps/playground/serve.mjs", "0"], { cwd, stdio: ["ignore", "pipe", "inherit"] });
  t.after(() => server.kill());
  const lines = createInterface({ input: server.stdout });
  const { value } = await lines[Symbol.asyncIterator]().next();
  const port = value.match(/localhost:(\d+)/)[1];
  return { server, base: "http://127.0.0.1:" + port };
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

test("preview cleanup protects other servers and unmarked folders", { timeout: 60000, skip: process.platform === "win32" }, async t => {
  const fixture = previewCopy(t);
  const review = join(fixture, "review");
  mkdirSync(review, { recursive: true });
  const legacy = mkdtempSync(join(review, "dev-"));
  writeFileSync(join(legacy, "keep"), "unowned");
  const open = async () => {
    const before = new Set(readdirSync(review));
    const { base, server } = await startPreview(t, fixture);
    const created = readdirSync(review).filter(name => name.startsWith("dev-") && !before.has(name));
    assert.equal(created.length, 1);
    const dir = join(review, created[0]);
    const stop = async signal => {
      const exit = once(server, "exit");
      assert.ok(server.kill(signal));
      await exit;
    };
    return { base, dir, stop };
  };
  const live = await open();
  assert.equal((await fetch(live.base + "/")).status, 200);
  const closing = await open();
  await closing.stop("SIGHUP");
  assert.ok(!existsSync(closing.dir), "terminal close must remove its own stage");
  const orphan = await open();
  await orphan.stop("SIGKILL");
  assert.ok(existsSync(orphan.dir));
  const copied = mkdtempSync(join(review, "dev-"));
  cpSync(join(orphan.dir, ".nowind-preview"), join(copied, ".nowind-preview"));
  const next = await open();
  assert.ok(existsSync(copied), "a copied marker does not establish ownership");
  assert.ok(!existsSync(orphan.dir), "a restart must reclaim an abandoned preview");
  assert.equal(readFileSync(join(legacy, "keep"), "utf8"), "unowned");
  assert.ok(existsSync(join(live.dir, "public/index.html")));
  assert.equal((await fetch(live.base + "/")).status, 200);
  await next.stop("SIGTERM");
  await live.stop("SIGINT");
  assert.ok(!existsSync(next.dir) && !existsSync(live.dir));
});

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

test("the nonrecursive preview follows new and replaced directories", { timeout: 60000 }, async t => {
  const fixture = previewCopy(t);
  // Exercise the Node 18 Linux fallback on hosts with native recursive watches too.
  writeFileSync(join(fixture, "nonrecursive.cjs"), `
    const fs = require("node:fs");
    // A notification during the first file lookup invalidates the next request.
    // It must not turn a missing file into a staging error.
    let onChange;
    const stat = fs.promises.stat;
    fs.promises.stat = async (...args) => {
      if (onChange) {
        onChange("change", "llms.txt");
        onChange = undefined;
      }
      return stat(...args);
    };
    const watch = fs.watch;
    fs.watch = (path, options, listener) => {
      if (options?.recursive) throw Object.assign(new Error("No recursive watch"), { code: "ERR_FEATURE_UNAVAILABLE_ON_PLATFORM" });
      if (path === process.cwd()) onChange = listener ?? options;
      // Simulate a missed notification when a watched directory disappears.
      const watcher = watch(path, (...args) => {
        if (!fs.existsSync("drop-events")) (listener ?? options)(...args);
      });
      if (path.endsWith(require("node:path").join("new-theme", "styles"))) fs.writeFileSync("watch-installed", path);
      return watcher;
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
    // A stale directory stamp could mask missing watches by restaging every request.
    assert.equal(readFileSync(join(fixture, "watch-installed"), "utf8"), dir);
    // In-place writes require the new directory's own watch.
    writeFileSync(join(dir, "app.css"), name + " edit");
    await expectText(name + " edit");
    writeFileSync(join(fixture, "incoming"), name + " update");
    renameSync(join(fixture, "incoming"), join(dir, "app.css"));
    await expectText(name + " update");
    writeFileSync(join(fixture, "drop-events"), "");
    rmSync(dir, { recursive: true });
    await expectText("Not found");
    rmSync(join(fixture, "drop-events"));
    rmSync(join(fixture, "watch-installed"));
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
