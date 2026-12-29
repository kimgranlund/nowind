// The mount table: which folder on disk serves each part of the site's URL space. The URL space is the published one
// (kimgranlund.github.io/nowind/site/…), so every href in a page stays as it is while the files live under apps/.
// The dev server, the review, the link check and the Pages staging all resolve through it.

// URL prefix, disk prefix (repository-relative), longest URL prefix first.
export const MOUNTS = [
  ["/site/playground/", "apps/playground/"],
  ["/site/", "apps/docs/"],
  ["/packages/", "packages/"],
  ["/index.html", "index.html"],
  ["/llms.txt", "llms.txt"],
];

// Server-side files under a mount, which no URL serves.
export const UNSERVED = ["apps/docs/build/", "apps/playground/serve.mjs", "apps/playground/playground-gateway.mjs", "apps/playground/playground-agent.mjs", "apps/playground/server/"];

const unserved = (disk) => UNSERVED.some((u) => (u.endsWith("/") ? disk.startsWith(u) : disk === u));

// A URL path (/site/docs/c-button.html) to its repository-relative file (apps/docs/docs/c-button.html), or null for a
// URL outside the mounts. A path ending in / gets index.html first.
export function toDisk(urlPath) {
  const url = urlPath.endsWith("/") ? urlPath + "index.html" : urlPath;
  for (const [u, d] of MOUNTS) {
    const hit = u.endsWith("/") ? url.startsWith(u) : url === u;
    if (!hit) continue;
    const disk = d + url.slice(u.length);
    if (disk.split("/").includes("..")) return null;
    return unserved(disk) ? null : disk;
  }
  return null;
}

// A repository-relative file to its URL path, or null for a file no mount serves.
export function toUrl(diskPath) {
  if (unserved(diskPath)) return null;
  for (const [u, d] of [...MOUNTS].sort((a, b) => b[1].length - a[1].length)) {
    const hit = d.endsWith("/") ? diskPath.startsWith(d) : diskPath === d;
    if (hit) return u + diskPath.slice(d.length);
  }
  return null;
}
