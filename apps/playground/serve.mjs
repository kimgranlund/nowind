#!/usr/bin/env node
// Serves the repository for local previews with caching turned off, so an edited stylesheet (and every file it
// @imports) is fetched fresh on each reload.
// It also mounts the playground gateway (apps/playground/playground-gateway.mjs) at /api/playground/{project}/*.
// Every other URL resolves through the mount table (apps/mounts.mjs), so the site keeps its published URLs (/site/…)
// and a URL outside the mounts is a 404.
// Usage: npm run dev, or node apps/playground/serve.mjs [port]   (default 8765; npm run dev -- 9000 for another)
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join, normalize, extname, sep } from "node:path";
import { createPlaygroundGateway } from "./playground-gateway.mjs";
import { toDisk } from "../mounts.mjs";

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
};

const playground = createPlaygroundGateway(root);

const NO_CACHE = { "Cache-Control": "no-store, max-age=0", Pragma: "no-cache", Expires: "0" };

createServer(async (req, res) => {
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
  const disk = toDisk(decoded.endsWith("/") && !url.endsWith("/") ? url + "/" : url) ?? toDisk(url + "/");
  let path = disk === null ? null : normalize(join(root, disk));
  if (path !== null && path !== root && !path.startsWith(root + sep)) {
    res.writeHead(403, NO_CACHE).end("Forbidden");
    return;
  }
  try {
    if (path === null) throw new Error("not mounted");
    if ((await stat(path)).isDirectory()) path = join(path, "index.html");
    const body = await readFile(path);
    res.writeHead(200, { "Content-Length": body.length, "Content-Type": TYPES[extname(path)] ?? "application/octet-stream", "X-Nowind-Root": encodeURIComponent(root), ...NO_CACHE });
    res.end(req.method === "HEAD" ? undefined : body);
    console.log(`200 ${pathname}`);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...NO_CACHE }).end("Not found");
    console.log(`404 ${pathname}`);
  }
}).listen(port, "127.0.0.1", () => console.log(`Nowind dev server: http://localhost:${port}/ (no caching)`));
