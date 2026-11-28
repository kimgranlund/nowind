#!/usr/bin/env node
// Checks the rules AGENTS.md states. Usage:
//   node scripts/check.mjs              check this repository
//   node scripts/check.mjs --self-test  break a copy twenty-three ways and confirm each check fails
import { readFileSync, readdirSync, statSync, cpSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, relative } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync } from "node:child_process";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..");

const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [p];
});

// The CSS Nowind owns: everything except the copied colour library.
const ownCss = (root) => [
  join(root, "theme.css"),
  join(root, "reset.css"),
  join(root, "defaults.css"),
  join(root, "nowind.css"),
  ...walk(join(root, "theme")).filter((p) => p.endsWith(".css") && !p.includes(`${join("theme", "colors-raw")}`)),
  ...walk(join(root, "dist")).filter((p) => p.endsWith(".css")),
];

// Companion suffixes (--{role}--line-height) are named on their own in prose; they are not tokens.
const COMPANIONS = new Set(["line-height", "font-weight", "font-family", "letter-spacing", "font-variant-numeric", "text-transform", "font-style", "font-variant-ligatures"]);

const GENERATED = [
  "nowind.css",
  "reset.css",
  "defaults.css",
  "nowind.manifest.json",
  "classes.md",
  "theme/theme.typography.css",
  "theme/theme.typography.manifest.json",
  "theme/theme.space.css",
  "theme/theme.space.manifest.json",
  "theme/theme.shadows.css",
  "theme/theme.shadows.manifest.json",
  "theme/theme.motion.css",
  "theme/theme.motion.manifest.json",
  "theme/theme.materials.css",
  "theme/theme.materials.manifest.json",
  "dist/nowind.bundle.css",
  "dist/nowind.min.css",
  "dist/nowind.theme.min.css",
  "dist/nowind.reset.min.css",
  "dist/nowind.defaults.min.css",
  "dist/nowind.utilities.min.css",
  "dist/nowind.components.css",
  "dist/nowind.components.min.css",
  "nowind.components.manifest.json",
  "nowind.defaults.manifest.json",
  ...readdirSync(join(repo, "site", "docs")).filter((n) => n.endsWith(".html")).map((n) => `site/docs/${n}`),
  "site/search.json",
  "components.manifest.json",
  "classes.manifest.json",
  "site/index.html",
  "site/components.html",
  "site/specimen.html",
  "site/utilities.html",
  "site/playground/index.html",
  "site/playground/agent-chat/index.html",
];

// A small JSON Schema check, for the subset the playground schemas use: type, const, enum, required, properties,
// additionalProperties, items, minItems, minLength, pattern, minimum.
function validate(value, sch, where, errors, path = "") {
  const at = `${where}${path ? ` at ${path}` : ""}`;
  const kind = Array.isArray(value) ? "array" : value === null ? "null" : Number.isInteger(value) ? "integer" : typeof value;
  if (sch.const !== undefined && value !== sch.const) return errors.push(`${at}: must be ${JSON.stringify(sch.const)}.`);
  if (sch.enum && !sch.enum.includes(value)) return errors.push(`${at}: must be one of ${sch.enum.join(", ")}.`);
  if (sch.type && !(sch.type === kind || (sch.type === "number" && kind === "integer"))) return errors.push(`${at}: must be ${sch.type}, is ${kind}.`);
  if (kind === "string") {
    if (sch.minLength && value.length < sch.minLength) errors.push(`${at}: must not be empty.`);
    if (sch.pattern && !new RegExp(sch.pattern).test(value)) errors.push(`${at}: must match ${sch.pattern}.`);
  }
  if ((kind === "integer") && sch.minimum !== undefined && value < sch.minimum) errors.push(`${at}: must be at least ${sch.minimum}.`);
  if (kind === "array") {
    if (sch.minItems && value.length < sch.minItems) errors.push(`${at}: needs at least ${sch.minItems} item(s).`);
    if (sch.items) value.forEach((x, i) => validate(x, sch.items, where, errors, `${path}[${i}]`));
  }
  if (kind === "object") {
    for (const r of sch.required ?? []) if (!(r in value)) errors.push(`${at}: needs ${r}.`);
    for (const [k, x] of Object.entries(value)) {
      const p = sch.properties?.[k];
      if (p) validate(x, p, where, errors, `${path}.${k}`);
      else if (sch.additionalProperties === false) errors.push(`${at}: ${k} isn't in the schema.`);
      else if (typeof sch.additionalProperties === "object") validate(x, sch.additionalProperties, where, errors, `${path}.${k}`);
    }
  }
}

function check(root) {
  const errors = [];
  const rel = (p) => relative(root, p);

  // 0. A page's own stylesheet (data-page-css) names no Nowind class: its rules are unlayered, so they would beat the
  // utility of the same name wherever the site's chrome uses it (the site map's grid, for one).
  {
    const bundle = readFileSync(join(root, "dist", "nowind.min.css"), "utf8");
    const nowindClasses = new Set([...bundle.matchAll(/\.([a-zA-Z][\w-]*)(?![\w\\-])/g)].map((m) => m[1]));
    for (const file of ["site/specimen.html", "site/utilities.html", "site/components.html", "site/index.html"].map((f) => join(root, f)).filter(existsSync)) {
      const style = (readFileSync(file, "utf8").match(/<style data-page-css>([\s\S]*?)<\/style>/) || [, ""])[1];
      const selectors = [...style.matchAll(/([^{}]+)\{[^}]*\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
      const clash = [...new Set(selectors.map((x) => (x.match(/^\.([a-zA-Z][\w-]*)$/) || [])[1]).filter((c) => c && nowindClasses.has(c)))];
      if (clash.length) errors.push(`${rel(file)}: its page stylesheet redefines ${clash.map((c) => "." + c).join(", ")}, which Nowind also defines, so the page's rule beats the utility everywhere on the page. Fix: give the page's class its own name (spec-grid).`);
    }
  }

  // 1. No comments in the CSS. 2. No color-mix().
  for (const file of ownCss(root)) {
    const css = readFileSync(file, "utf8");
    if (/\/\*/.test(css)) errors.push(`${rel(file)}: has a comment. Fix: move the note into its manifest.`);
    if (/color-mix\(/.test(css)) errors.push(`${rel(file)}: uses color-mix(). Fix: use an alpha step (--{palette}-a1..a12).`);
  }

  // 3. Every concrete token a manifest names is defined in the CSS.
  const defined = new Set();
  for (const file of [...ownCss(root), ...walk(join(root, "theme", "colors-raw")).filter((p) => p.endsWith(".css"))]) {
    for (const m of readFileSync(file, "utf8").matchAll(/(--[\w-]+)\s*:/g)) defined.add(m[1]);
  }
  const manifests = [join(root, "nowind.manifest.json"), ...readdirSync(join(root, "theme")).filter((n) => n.endsWith(".manifest.json")).map((n) => join(root, "theme", n))];
  for (const file of manifests) {
    const text = readFileSync(file, "utf8");
    JSON.parse(text);
    // A token followed by "-{", "-N" or a placeholder is a pattern, and a flag followed by a number is a CLI option.
    for (const m of text.matchAll(/(?<![\w}-])--[a-z][a-z0-9-]*[a-z0-9](?![\w{-]|\s\d)/g)) {
      if (COMPANIONS.has(m[0].slice(2))) continue;
      if (!defined.has(m[0])) errors.push(`${rel(file)}: names ${m[0]}, which no CSS file defines. Fix: update the manifest in the same change as the CSS.`);
    }
  }

  // 4. Every token the theme declares is in a manifest: named outright, or matched by a manifest pattern
  // ({a,b} for a set, {name} for any part, -N for a number), so a new token can't ship undocumented.
  const docText = [...manifests, join(root, "nowind.defaults.manifest.json")].map((f) => readFileSync(f, "utf8")).join("\n");
  const named = new Set(docText.match(/--[a-zA-Z](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?/g));
  // A pattern names a family: {a,b} is a set, {1..12} a number, {palette}, {status} and {role} the colour and type-role manifests' names, and any
  // other {name} one part. A pattern counts only with a fixed or bounded part: --{role} alone would match every token.
  const colors = JSON.parse(readFileSync(join(root, "theme", "theme.colors.manifest.json"), "utf8"));
  const roles = JSON.parse(readFileSync(join(root, "theme", "theme.type-roles.manifest.json"), "utf8")).roles.map((r) => r.role.slice(2));
  const VOCAB = { palette: Object.keys(colors.palettes), status: ["danger", "warning", "success", "info"], role: roles };
  const shapes = [];
  for (const p of new Set(docText.match(/--[a-zA-Z0-9{},.|-]*(\{[^}]*\}|-N\b|-N-)[a-zA-Z0-9{},.|-]*/g) || [])) {
    let bounded = false;
    const src = p.replace(/[.,|]+$/, "").replace(/\{([^}]*)\}|-N(?=-|$)/g, (all, x) => {
      if (x === undefined) { bounded = true; return "-\\d+"; }
      if (/^\d+\.\.\d+$/.test(x)) { bounded = true; return "\\d+"; }
      if (x.includes(",")) { bounded = true; return `(${x.split(",").join("|")})`; }
      if (VOCAB[x]) { bounded = true; return `(${VOCAB[x].join("|")})`; }
      return "[a-z0-9-]+";
    });
    if (bounded || /[a-zA-Z0-9]/.test(p.replace(/\{[^}]*\}/g, "").replace(/-N(?=-|$)/g, ""))) shapes.push(new RegExp("^" + src + "$"));
  }
  const themeCss = [...readdirSync(join(root, "theme")).filter((n) => n.endsWith(".css")).map((n) => join(root, "theme", n)),
    ...readdirSync(join(root, "theme", "colors-semantic")).filter((n) => n.endsWith(".css")).map((n) => join(root, "theme", "colors-semantic", n))];
  const seen = new Set();
  for (const file of themeCss) {
    for (const m of readFileSync(file, "utf8").matchAll(/(--[\w-]+)\s*:/g)) {
      const t = m[1];
      if (seen.has(t) || t.startsWith("--_")) continue;
      seen.add(t);
      if (!named.has(t) && !shapes.some((r) => r.test(t))) errors.push(`${rel(file)}: declares ${t}, which no manifest names or matches. Fix: add it (or its pattern) to the manifest in the same change.`);
    }
  }

  // 5. Controls share one recipe: every interactive element sized as a control has a border width (transparent on solid
  // or ghost fills, never border-0), a radius class and control padding. Examples have no control classes, so this covers the site's own chrome.
  const pages = [...readdirSync(join(root, "site")).filter((n) => n.endsWith(".html")).map((n) => join(root, "site", n)),
    ...readdirSync(join(root, "site", "docs")).filter((n) => n.endsWith(".html")).map((n) => join(root, "site", "docs", n))];
  for (const file of pages) {
    const text = readFileSync(file, "utf8");
    for (const m of text.matchAll(/<(a|button|summary|input|select|textarea)\b[^>]*\sclass="([^"]*)"/g)) {
      const t = m[2].split(/\s+/);
      if (!t.includes("h-control") && !t.includes("size-control")) continue;
      const miss = [];
      if (t.includes("border-0") || !t.some((x) => /^border(-[xytblr])?(-[24])?$/.test(x))) miss.push("a border width (border, with border-transparent on a fill)");
      if (!t.some((x) => /^rounded(-|$)/.test(x))) miss.push("a radius (rounded-sm)");
      if (t.includes("h-control") && !t.includes("px-control") && !t.includes("w-full")) miss.push("px-control");
      if (miss.length) errors.push(`${rel(file)}: <${m[1]} class="${m[2].slice(0, 60)}…"> lacks ${miss.join(", ")}. Fix: follow the control recipe in AGENTS.md.`);
    }
  }

  // 6. Examples (component snippets, showcase blocks) use regular classes only; scripts/templates.py --lint lists any semantic one.
  try {
    execFileSync("python3", [join(root, "scripts", "templates.py"), "--lint"], { cwd: root, encoding: "utf8" });
  } catch (e) {
    const lines = String(e.stdout || "").split("\n").filter(Boolean);
    if (lines.length) errors.push(...lines);
    else errors.push(`scripts/templates.py --lint failed: ${String(e.stderr || e.message).trim().split("\n").pop()}`);
  }

  // 6b. The page lint (templates.py --lint-file) passes a page written with convenience classes, expanding them to
  // their stacks, and still catches a real fault in one.
  {
    const dir = mkdtempSync(join(tmpdir(), "nowind-lintfile-"));
    const page = (inner) => `<!doctype html><html><body><main class="flex flex-col gap-md p-md">${inner}</main></body></html>`;
    const good = page('<button class="btn btn-primary rounded-full"><span>Save</span></button><span class="badge badge-success"><span>Paid</span></span><div class="card"><p>Body</p></div>');
    const bad = page('<button class="btn btn-primary h-nested"><span>Save</span></button>');
    const gap = page('<div class="flex border-b border-neutral-6" role="tablist"><button role="tab" aria-selected="true" class="inline-flex items-center h-control px-control gap-gutter border-b-2 border-transparent selected:border-accent-1-8 bg-transparent fg-neutral-12 text-base font-medium rounded-none"><span>Profile</span></button></div>');
    writeFileSync(join(dir, "good.html"), good); writeFileSync(join(dir, "bad.html"), bad); writeFileSync(join(dir, "gap.html"), gap);
    const lint = (f) => { try { execFileSync("python3", [join(root, "scripts", "templates.py"), "--lint-file", join(dir, f)], { cwd: root, encoding: "utf8", stdio: "pipe" }); return ""; } catch (e) { return (e.stdout || "") + (e.stderr || "") || "failed"; } };
    const g = lint("good.html"), b = lint("bad.html");
    if (g) errors.push(`templates.py --lint-file: rejects a correct page with convenience classes: ${g.split("\n")[0].slice(0, 200)}. Fix: expand_convenience in scripts/templates.py.`);
    if (!/some sides only/.test(lint("gap.html"))) errors.push("templates.py --lint-file: passes a tab whose border-b-2 leaves the default border on its other sides. Fix: defaults_gap_audit in scripts/templates.py must see the author's own classes.");
    if (!b) errors.push("templates.py --lint-file: passes a page whose btn also carries h-nested. Fix: the page lint must expand convenience classes before the geometry rules run.");
    rmSync(dir, { recursive: true, force: true });
  }

  // 8. Every playground project (site/playground/{id}) has a session, gateway and context that pass their JSON Schemas
  // (site/playground/schemas) and agree with each other, and a replay that parses.
  const pg = join(root, "site", "playground");
  if (existsSync(pg)) {
    const schema = (n) => JSON.parse(readFileSync(join(pg, "schemas", `${n}.schema.json`), "utf8"));
    for (const id of readdirSync(pg).filter((n) => n !== "schemas" && statSync(join(pg, n)).isDirectory())) {
      const dir = join(pg, id), where = `site/playground/${id}`;
      const read = (f, label) => { try { return JSON.parse(readFileSync(join(dir, f), "utf8")); } catch (e) { errors.push(`${where}/${f}: ${label} doesn't parse (${e.message}). Fix: valid JSON.`); return null; } };
      const session = read("session.json", "the session");
      if (!session) continue;
      validate(session, schema("session"), `${where}/session.json`, errors);
      if (session.id !== id) errors.push(`${where}/session.json: id is ${session.id}, not the folder name ${id}. Fix: make them match.`);
      const gateway = read(session.connection?.gateway ?? "gateway.json", "the gateway");
      const context = read(session.connection?.context ?? "context.json", "the context");
      if (gateway) validate(gateway, schema("gateway"), `${where}/${session.connection.gateway}`, errors);
      if (context) validate(context, schema("context"), `${where}/${session.connection.context}`, errors);
      if (gateway) {
        const model = gateway.models?.find((m) => m.value === session.composer?.model);
        if (!model) errors.push(`${where}/session.json: composer.model ${session.composer?.model} isn't a model in the gateway. Fix: use one of ${gateway.models?.map((m) => m.value).join(", ")}.`);
        else if (!model.thinkingOptions.some((t) => t.value === session.composer.thinking)) errors.push(`${where}/session.json: composer.thinking ${session.composer.thinking} isn't offered by ${model.value}.`);
        for (const m of gateway.models ?? []) if (!gateway.providers?.some((p) => p.id === m.provider)) errors.push(`${where}: model ${m.value} names provider ${m.provider}, which the gateway doesn't define.`);
      }
      if (context) {
        for (const sid of session.context?.sources ?? []) if (!context.sources?.some((x) => x.id === sid)) errors.push(`${where}/session.json: context source ${sid} isn't in the context file. Fix: use one of ${context.sources?.map((x) => x.id).join(", ")}.`);
        for (const src of context.sources ?? []) for (const f of src.files ?? []) if (!existsSync(join(root, f))) errors.push(`${where}: context source ${src.id} reads ${f}, which doesn't exist.`);
      }
      const replay = join(dir, session.connection?.replay ?? "replay.jsonl");
      if (!existsSync(replay)) errors.push(`${where}: no replay at ${session.connection?.replay}. Fix: record one, so the demo works where no gateway answers.`);
      else readFileSync(replay, "utf8").split("\n").filter(Boolean).forEach((line, i) => {
        try {
          const t = JSON.parse(line);
          if (typeof t.prompt !== "string" || !Array.isArray(t.events) || t.events.some((e) => !["step", "delta", "complete", "error"].includes(e.type))) throw new Error("each line is {prompt, events: [{type: step|delta|complete|error}]}");
        } catch (e) { errors.push(`${where}/${session.connection.replay}: line ${i + 1}: ${e.message}.`); }
      });
    }
  }

  // 7. AGENTS.md names every file in the repo (by path, glob or directory), and every path it names exists.
  {
    const agents = readFileSync(join(root, "AGENTS.md"), "utf8");
    const fenced = [...agents.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].map((m) => m[1]);
    const prose = agents.replace(/```[\s\S]*?```/g, "");
    const tokens = [...fenced, ...[...prose.matchAll(/`([^`\n]+)`/g)].map((m) => m[1])].flatMap((t) => t.split(/\s+/));
    const refs = new Set(tokens.filter((t) => /^[\w.*/-]+$/.test(t) && /[./]/.test(t)));
    const glob = (pat) => new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*") + "$");
    const rowDirs = [...agents.matchAll(/^\| `([\w/-]+\/)`/gm)].map((m) => m[1]);
    const covers = (f) => [...refs].some((r) => r === f || (r.includes("*") && glob(r).test(f))) || rowDirs.some((d) => f.startsWith(d));
    const listed = [
      ...readdirSync(root).filter((n) => /\.(css|json|md|html)$/.test(n)),
      ...["site", "scripts", "theme", "dist"].flatMap((d) => existsSync(join(root, d)) ? readdirSync(join(root, d)).filter((n) => /\.(css|json|md|html|js|mjs|py)$/.test(n)).map((n) => `${d}/${n}`) : []),
    ];
    for (const f of listed) if (!covers(f)) errors.push(`${f}: AGENTS.md doesn't name it. Fix: add it to the table in "Where things live".`);
    for (const r of refs) {
      if (!r.includes("/") || /^(https?:|\.\.?\/|@|--)/.test(r) || /[{}]/.test(r) || !/(\.(css|json|md|html|js|mjs|py)|\/)$/.test(r.split(/[#:]/)[0])) continue;
      const path = r.split(/[#:]/)[0];
      const ok = path.includes("*") ? readdirSync(join(root, dirname(path))).some((n) => glob(path).test(`${dirname(path)}/${n}`)) : existsSync(join(root, path));
      if (!ok) errors.push(`AGENTS.md: names ${r}, which doesn't exist. Fix: update the path.`);
    }
  }

  // 4. Generated files match what the scripts write.
  const tmp = mkdtempSync(join(tmpdir(), "nowind-check-"));
  try {
    cpSync(root, tmp, { recursive: true, filter: (p) => !p.includes(`${join(root, ".git")}`) });
    for (const script of ["utopia.mjs", "shadows.mjs", "motion.mjs", "materials.mjs", "utilities.mjs", "bundle.mjs", "components.mjs"]) {
      execFileSync(process.execPath, [join(tmp, "scripts", script)], { cwd: tmp, stdio: "ignore" });
    }
    execFileSync("python3", [join(tmp, "scripts", "templates.py"), join(tmp, "site", "docs")], { cwd: tmp, stdio: "ignore" });
    for (const f of GENERATED) {
      const a = join(root, f), b = join(tmp, f);
      if (!existsSync(a)) { errors.push(`${f}: missing. Fix: run the scripts in AGENTS.md order.`); continue; }
      if (readFileSync(a, "utf8") !== readFileSync(b, "utf8")) errors.push(`${f}: differs from what the scripts write. Fix: edit the script or the theme, then run node scripts/utopia.mjs, shadows.mjs, utilities.mjs, bundle.mjs and components.mjs.`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  return errors;
}

if (process.argv.includes("--self-test")) {
  const breaks = [
    ["semantic class in an example", "site/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-group">[\s\S]*?class="[^"]*?)\bp-md\b/, "$1p-surface")],
    ["control without a border", "site/components.html", (s) => s.replace(/(<button[^>]*class="[^"]*\bh-control\b[^"]*?)\bborder\b/, "$1border-0")],
    ["comment in theme CSS", "theme/theme.colors.css", (s) => s.replace(":root {", ":root {\n  /* note */")],
    ["color-mix()", "theme/theme.type-roles.css", (s) => s.replace("{", "{\n  --x: color-mix(in oklab, red, blue);")],
    ["token no manifest names", "theme/theme.geometry.css", (s) => s.replace(":root", ":root {\n  --undocumented-length: 1px;\n}\n:root"), "which no manifest names"],
    ["built-from slug that no entry has", "scripts/pattern_docs.py", (s) => s.replace('"components": ["card", "button", "text-field"]', '"components": ["card", "buton", "text-field"]'), "which no entry has"],
    ["entry without a release", "scripts/block_docs.py", (s) => s.replace('"slug": "hero", "since": "0.20.0",', '"slug": "hero",'), "since is"],
    ["playground session naming a missing context source", "site/playground/agent-chat/session.json", (s) => s.replace('"sources": ["classes",', '"sources": ["clases",'), "isn't in the context file"],
    ["playground gateway off its schema", "site/playground/agent-chat/gateway.json", (s) => s.replace('"adapter": "anthropic-messages"', '"adapter": "openai"'), "must be"],
    ["manifest names an undefined token", "theme/theme.geometry.manifest.json", (s) => s.replace('"--slot"', '"--slot-missing"')],
    ["hand-edited generated file", "nowind.css", (s) => s + "\n.hand-edit { color: red; }\n"],
    ["file AGENTS.md doesn't name", "site/unlisted.html", () => "<!doctype html>\n"],
    ["small control beside full-size ones", "site/components.html", (s) => s.replace(/(<button [^>]*aria-label="Settings">.*?<\/button>)/, '$1<button class="size-nested" aria-label="X"><i class="icon icon-sm ph ph-x"></i></button>')],
    ["badge off the geometry contract", "site/components.html", (s) => s.replace(/(class="inline-flex items-center h-nested )px-nested( rounded-full border)/, "$1px-2xs$2")],
    ["card off the geometry contract", "site/components.html", (s) => s.replace('<div class="p-md rounded-md bg-neutral-1 border border-neutral-6', '<div class="p-md rounded-sm bg-neutral-1 border border-neutral-6')],
    ["class that doesn't exist", "site/components.html", (s) => s.replace("hover:bg-neutral-4 pressed:bg-white", "hover:bg-neutral-4 pressed:bg-neutral-13")],
    ["state variant without its attribute", "site/components.html", (s) => s.replace('<button aria-pressed="false" class="inline-flex items-center h-full px-nested', '<button class="inline-flex items-center h-full px-nested')],
    ["palette step off its job", "site/components.html", (s) => s.replace('<span class="text-sm fg-neutral-11">6 min read</span>', '<span class="text-sm fg-neutral-5">6 min read</span>')],
    ["text on a solid off its contrast token", "site/components.html", (s) => s.replace("bg-accent-1-9 fg-accent-1-contrast", "bg-accent-1-9 fg-neutral-12")],
    ["table header off the size contract", "site/components.html", (s) => s.replace('<th class="text-start h-control px-control text-sm font-medium', '<th class="text-start h-control px-control font-medium')],
    ["text off the size contract", "site/components.html", (s) => s.replace('<li class="flex items-center gap-xs text-base">', '<li class="flex items-center gap-xs text-sm">')],
    ["field box sized by padding", "site/components.html", (s) => s.replace(/<div class="flex items-center gap-gutter h-control px-control rounded-sm border[^"]*">(\s*<i class="icon ph ph-magnifying-glass)/, '<div class="flex items-center py-xs ps-xs pe-sm gap-gutter rounded-sm border bg-neutral-1">$1')],
    ["two classes set one property", "site/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-group">[\s\S]*?class="[^"]*?)\bh-control\b/, "$1h-control h-full")],
    ["oval round marker", "site/components.html", (s) => s.replace(/size-nested shrink-0 rounded-full border-2/, "p-3xs rounded-full border-2")],
    ["control gap from the space scale", "site/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-group">[\s\S]*?class="[^"]*?h-control px-control )gap-gutter\b/, "$1gap-xs")],
    ["control sized by padding", "site/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-group">[\s\S]*?<button class="[^"]*?)\bh-control px-control\b/, "$1py-xs px-sm")],
    ["text padding at an icon edge", "site/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-group">[\s\S]*?class="[^"]*?)\bps-xs pe-sm\b/, "$1px-sm")],
    ["page CSS reusing a Nowind class", "site/specimen.html", (s) => s.replace(".spec-grid {", ".grid {")],
    ["hover tint in place of state", "site/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-group">[\s\S]*?class="[^"]*?)\bstate\b/, "$1hover:bg-neutral-4")],
  ];
  let ok = true;
  for (const [name, file, mutate, expect] of breaks) {
    const tmp = mkdtempSync(join(tmpdir(), "nowind-selftest-"));
    try {
      cpSync(repo, tmp, { recursive: true, filter: (p) => !p.includes(`${join(repo, ".git")}`) });
      const target = join(tmp, file);
      const before = existsSync(target) ? readFileSync(target, "utf8") : "";
      const after = mutate(before);
      if (after === before) { console.log(`FAIL  self-test "${name}": the mutation did not apply`); ok = false; continue; }
      writeFileSync(target, after);
      const errors = check(tmp);
      const hit = expect ? errors.find((e) => e.includes(expect)) : errors[0];
      if (hit) console.log(`PASS  self-test "${name}" is caught: ${hit}`);
      else { console.log(`FAIL  self-test "${name}" was not caught`); ok = false; }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  console.log(ok ? "self-test: every break was caught" : "self-test: a break was missed");
  process.exit(ok ? 0 : 1);
}

const errors = check(repo);
for (const e of errors) console.log(`ERROR ${e}`);
console.log(`check: ${errors.length} error(s)`);
process.exit(errors.length ? 1 : 0);
