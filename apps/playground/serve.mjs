#!/usr/bin/env node
// Serve the same static tree as GitHub Pages, with fresh files on reload.
// Keep the local Playground API ahead of the static routes.
// Usage: npm run dev, or node apps/playground/serve.mjs [port]   (default 8765; npm run dev -- 9000 for another)
import { createServer } from "node:http";
import { hostname } from "node:os";
import { lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, watch, writeFileSync } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, normalize, extname, sep } from "node:path";
import { createPlaygroundGateway } from "./playground-gateway.mjs";
import { stage } from "../../tooling/build/pages.mjs";
import { renderCard } from "../../tooling/build/site-home.mjs";
import { homeSources } from "../docs/build/home.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const port = Number(process.argv[2] ?? process.env.PORT ?? 8765);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".wav": "audio/wav",
  ".webm": "video/webm",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".zip": "application/zip",
};

const playground = createPlaygroundGateway(root);

const NO_CACHE = { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache", Expires: "0" };

// Rebuild once after an edit, never for every asset in a page. Staging uses
// the published allowlists, including the guides and the Night Shift downloads.
const review = join(root, "review");
mkdirSync(review, { recursive: true });
// A hard kill skips exit handlers. Only reclaim our own marked stages on this
// host. A missing marker, a reused PID or an inaccessible process means keep.
const marker = ".nowind-preview";
function reclaimPreviews() {
  for (const entry of readdirSync(review, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^dev-[a-zA-Z0-9]{6}$/.test(entry.name)) continue;
    const dir = join(review, entry.name);
    try {
      const file = join(dir, marker);
      const meta = lstatSync(file, { throwIfNoEntry: false });
      if (!meta?.isFile() || meta.size > 16384 || (process.getuid && meta.uid !== process.getuid())) continue;
      const { path, host, pid } = JSON.parse(readFileSync(file, "utf8"));
      if (path !== dir || host !== hostname() || !Number.isSafeInteger(pid) || pid <= 0) continue;
      if (readdirSync(dir).some(name => name !== marker && name !== "public" && !/^\.render-[a-zA-Z0-9]{6}$/.test(name))) continue;
      try {
        process.kill(pid, 0);
      } catch (error) {
        if (error.code === "ESRCH") rmSync(dir, { recursive: true, force: true });
      }
    } catch {
      // A partial marker or a concurrent cleanup must not stop another server.
    }
  }
}
reclaimPreviews();
const scratch = mkdtempSync(join(review, "dev-"));
const site = join(scratch, "public");
process.on("exit", () => rmSync(scratch, { recursive: true, force: true }));
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.once(signal, () => process.exit());

writeFileSync(join(scratch, marker), JSON.stringify({ path: scratch, host: hostname(), pid: process.pid }));

let dirty = true, card;
const invalidate = () => { dirty = true; };
const fallbackRoots = [], directoryWatches = [];
for (const folder of ["apps", "packages"]) {
  const dir = join(root, folder);
  try {
    watch(dir, { recursive: true }, invalidate);
  } catch (error) {
    if (error.code !== "ERR_FEATURE_UNAVAILABLE_ON_PLATFORM") throw error;
    fallbackRoots.push(dir);
  }
}

// On Node 18 Linux a watch covers one directory inode. Before restaging, replace
// those watches so newly created and recreated subtrees are covered too.
function watchDirectory(dir) {
  directoryWatches.push({ dir, stamp: directoryStamp(dir), watcher: watch(dir, invalidate) });
  for (const item of readdirSync(dir, { withFileTypes: true })) {
    if (item.isDirectory() && item.name !== "node_modules") watchDirectory(join(dir, item.name));
  }
}

// Atomic saves replace the file and detach a watch on its old inode.
const rootInputs = new Set(["LICENSE", "llms.txt", "index.html"]);
watch(root, (_event, name) => {
  if (!name || rootInputs.has(name)) invalidate();
});

// A removed directory can lose its last notification along with its watch.
// Only the nonrecursive fallback needs to check directory entries on a cache hit.
function directoryStamp(dir) {
  const info = statSync(dir, { bigint: true, throwIfNoEntry: false });
  return info && `${info.dev}:${info.ino}:${info.mtimeNs}`;
}

function refresh() {
  if (!dirty && !directoryWatches.some(({ dir, stamp }) => directoryStamp(dir) !== stamp)) return;
  dirty = true;
  for (const { watcher } of directoryWatches) watcher.close();
  directoryWatches.length = 0;
  for (const dir of fallbackRoots) watchDirectory(dir);
  rmSync(site, { recursive: true, force: true });
  stage(site, root, null);
  card = undefined;
  dirty = false;
}

// Browsers request a single span to seek in a media file. Ignore multipart
// and malformed requests. A valid span outside the file gets a 416.
function byteRange(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!match || !(match[1] || match[2])) return;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const last = match[1] && match[2] ? Number(match[2]) : size - 1;
  if (match[1] && match[2] && last < start) return;
  if (start >= size) return null;
  return [start, Math.min(last, size - 1)];
}

const server = createServer(async (req, res) => {
  if (await playground(req, res)) { console.log(`api ${req.method} ${req.url}`); return; }
  const pathname = (req.url ?? "/").split(/[?#]/)[0] || "/";
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8", ...NO_CACHE }).end("Bad request");
    return;
  }
  const url = normalize(decoded).split(sep).join("/");
  let path = normalize(join(site, url));
  if (!path.startsWith(site + sep) && path !== site) {
    res.writeHead(403, NO_CACHE).end("Forbidden");
    return;
  }
  // A later edit can set dirty during stat or readFile. Only a failure in
  // this request's refresh means the stage is unavailable.
  let staging = true;
  try {
    refresh();
    staging = false;
    let body;
    if (url === "/nowind-share.png") {
      // Only this request needs a local browser. Keep its workspace private.
      card ??= renderCard(scratch, homeSources(root).card());
      body = card;
    } else {
      if ((await stat(path)).isDirectory()) {
        if (!url.endsWith("/")) {
          const suffix = req.url.slice(pathname.length);
          const location = url.split("/").map(encodeURIComponent).join("/") + "/" + suffix;
          res.writeHead(301, { Location: location, ...NO_CACHE }).end();
          return;
        }
        path = join(path, "index.html");
      }
      body = await readFile(path);
    }
    const type = TYPES[extname(path)] ?? "application/octet-stream";
    const headers = { "Content-Type": type, "X-Nowind-Root": encodeURIComponent(root), ...NO_CACHE };
    if (type.startsWith("audio/") || type.startsWith("video/")) {
      headers["Accept-Ranges"] = "bytes";
      if (req.method === "GET" && req.headers.range && !req.headers["if-range"]) {
        const span = byteRange(req.headers.range, body.length);
        if (span === null) {
          console.log(`416 ${pathname}`);
          res.writeHead(416, { ...headers, "Content-Range": `bytes */${body.length}`, "Content-Length": 0 }).end();
          return;
        }
        if (span) {
          const [start, end] = span;
          console.log(`206 ${pathname}`);
          res.writeHead(206, { ...headers, "Content-Range": `bytes ${start}-${end}/${body.length}`, "Content-Length": end - start + 1 });
          res.end(body.subarray(start, end + 1));
          return;
        }
      }
    }
    res.writeHead(200, { ...headers, "Content-Length": body.length });
    res.end(req.method === "HEAD" ? undefined : body);
    console.log(`200 ${pathname}`);
  } catch (error) {
    if (staging || url === "/nowind-share.png") {
      console.error(error);
      res.writeHead(503, { "Content-Type": "text/plain; charset=utf-8", ...NO_CACHE }).end(
        staging ? "Could not stage Nowind. Run npm run build and check the server log." : "Could not render the share card. Check NOWIND_CHROME.");
      return;
    }
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...NO_CACHE }).end("Not found");
    console.log(`404 ${pathname}`);
  }
});
server.listen(port, "127.0.0.1", () => console.log(`Nowind dev server: http://localhost:${server.address().port}/ (no caching)`));
