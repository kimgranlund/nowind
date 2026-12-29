// Pages-only output. No new browser dependency for npm builds or consumers.
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { homedir } from "node:os";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { homeSources } from "../../apps/docs/build/home.mjs";

function browser() {
  if (process.env.NOWIND_CHROME) return process.env.NOWIND_CHROME;
  const cache = join(homedir(), process.platform === "darwin" ? "Library/Caches/ms-playwright" : ".cache/ms-playwright");
  if (existsSync(cache)) {
    const shells = readdirSync(cache).filter((s) => s.startsWith("chromium_headless_shell-")).sort((a,b) => b.localeCompare(a, "en", { numeric:true }));
    for (const s of shells) for (const dir of readdirSync(join(cache, s))) {
      const bin = join(cache, s, dir, process.platform === "win32" ? "chrome-headless-shell.exe" : "chrome-headless-shell");
      if (existsSync(bin)) return bin;
    }
  }
  return process.platform === "darwin" ? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" : "google-chrome";
}

export function renderCard(dir, document) {
  const work = mkdtempSync(join(resolve(dir), ".render-"));
  try {
    const input = join(work, "card.html"), image = join(work, "card.png");
    writeFileSync(input, document);
    execFileSync(browser(), ["--headless", "--disable-gpu", "--no-first-run", "--disable-background-networking",
      "--user-data-dir=" + join(work, "profile"), "--force-device-scale-factor=1", "--window-size=1200,630",
      "--virtual-time-budget=2000", "--screenshot=" + image, pathToFileURL(input).href], { stdio: "pipe", timeout: 30000 });
    const data = readFileSync(image);
    if (data.readUInt32BE(16) !== 1200 || data.readUInt32BE(20) !== 630) throw Error("Unexpected share image size");
    return data;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

export function stageHome(out, root, render = renderCard) {
  const { files, card, mark, name } = homeSources(root);
  for (const [file, content] of Object.entries(files)) writeFileSync(join(out, file), content);
  writeFileSync(join(out, "nowind-share.png"), render(out, card()));
  const site = join(out, "site");
  for (const file of readdirSync(site, { recursive:true }).filter((p) => p.endsWith(".html"))) {
    const path = join(site, file), prefix = relative(dirname(path), out).replaceAll("\\", "/") + "/";
    const source = readFileSync(path, "utf8");
    const revised = source.replace('<link rel="icon" href="data:,">', `<link rel="icon" type="image/svg+xml" href="${prefix}nowind.svg">`)
      .replace(/<a href="[^"]*index.html" class="inline-flex items-center [^"]+"><i class="icon ph-bold ph-wind"><\/i>.*?<\/a>/,
        `<a href="${prefix}" class="inline-flex items-center gap-2 py-4 no-underline fg-neutral-12 hover:fg-accent-1-11 transition-colors" aria-label="${name}">${mark}<span class="font-display font-extrabold text-lg tracking-tight">${name}</span></a>`);
    if (revised !== source) writeFileSync(path, revised);
  }
  return Object.keys(files).length - 2 + 1;
}
