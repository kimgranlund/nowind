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
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...NO_CACHE }).end("Not found");
    console.log(`404 ${pathname}`);
  }
});
server.listen(port, "127.0.0.1", () => console.log(`Nowind dev server: http://localhost:${server.address().port}/ (no caching)`));
