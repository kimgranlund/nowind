#!/usr/bin/env node
// The docs site's and the playground's checks: page CSS, controls, chrome, the examples and page lints, the playground projects. Usage:
//   node tooling/checks/apps.mjs                     check this repository
//   node tooling/checks/apps.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node tooling/checks/apps.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { readFileSync, readdirSync, statSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { join, relative } from "node:path";
import { tmpdir } from "node:os";
import { execFileSync, spawnSync } from "node:child_process";
import { homeSources } from "../../apps/docs/build/home.mjs";
import { validate } from "../../packages/components/lib/schema.mjs";
import { repo, CHECKERS, collect, unitErrors, isMain, main } from "./breaks.mjs";

export function check(root, { until } = {}) {
  const errors = collect(until);
  const rel = (p) => relative(root, p);

  // 0. A page's own stylesheet (data-page-css) names no Nowind class: its rules are unlayered, so they would beat the
  // utility of the same name wherever the site's chrome uses it (a guide's grid, for one).
  {
    const bundle = readFileSync(join(root, "packages/core/dist", "nowind.min.css"), "utf8");
    const nowindClasses = new Set([...bundle.matchAll(/\.([a-zA-Z][\w-]*)(?![\w\\-])/g)].map((m) => m[1]));
    for (const file of ["apps/docs/specimen.html", "apps/docs/utilities.html", "apps/docs/components.html", "apps/docs/index.html"].map((f) => join(root, f)).filter(existsSync)) {
      const style = (readFileSync(file, "utf8").match(/<style data-page-css>([\s\S]*?)<\/style>/) || [, ""])[1];
      const selectors = [...style.matchAll(/([^{}]+)\{[^}]*\}/g)].flatMap((m) => m[1].split(",").map((x) => x.trim()));
      const clash = [...new Set(selectors.map((x) => (x.match(/^\.([a-zA-Z][\w-]*)$/) || [])[1]).filter((c) => c && nowindClasses.has(c)))];
      if (clash.length) errors.push(`${rel(file)}: its page stylesheet redefines ${clash.map((c) => "." + c).join(", ")}, which Nowind also defines, so the page's rule beats the utility everywhere on the page. Fix: give the page's class its own name (spec-grid).`);
    }
  }

  // 5. Controls share one recipe: every interactive element sized as a control has a border width (transparent on solid
  // or ghost fills, never border-0), a radius class and control padding. Examples have no control classes, so this covers the site's own chrome.
  const pages = [...readdirSync(join(root, "apps", "docs")).filter((n) => n.endsWith(".html")).map((n) => join(root, "apps", "docs", n)),
    ...readdirSync(join(root, "apps", "docs", "docs")).filter((n) => n.endsWith(".html")).map((n) => join(root, "apps", "docs", "docs", n))];
  const product = join(root, "apps/docs/build/home.html");
  const { files } = homeSources(root);
  const pageText = (file) => file === product ? files["index.html"] : readFileSync(file, "utf8");
  pages.push(product);
  for (const file of pages) {
    const text = pageText(file);
    for (const m of text.matchAll(/<(a|button|summary|input|select|textarea)\b[^>]*\sclass="([^"]*)"/g)) {
      const t = m[2].split(/\s+/);
      const H = t.includes("h-8"), SQ = t.includes("size-8");
      if (!H && !SQ) continue;
      const miss = [];
      if (["px-0", "border-0", "bg-transparent"].every((x) => t.includes(x)) && (m[1] === "button" || m[1] === "summary")) {  // a text trigger: no box, so no border or padding
        if (!H) miss.push("h-8");
        if (!t.includes("rounded-xs")) miss.push("rounded-xs (the focus ring's corner)");
      } else {
      if (t.includes("border-0") || !t.some((x) => /^border(-[xytblr])?(-[24])?$/.test(x))) miss.push("a border width (border, with border-transparent on a fill)");
      if (!t.some((x) => /^rounded(-|$)/.test(x))) miss.push("a radius (rounded-sm)");
      if (H && !t.some((x) => /^p[xse]-/.test(x)) && !t.includes("w-full")) miss.push("inline padding (px-4, or ps-1 at an icon edge)");
      }
      if (miss.length) errors.push(`${rel(file)}: <${m[1]} class="${m[2].slice(0, 60)}…"> lacks ${miss.join(", ")}. Fix: follow the control recipe in apps/docs/INSTRUCTIONS.md.`);
    }
  }

  // 5b. The site's own chrome uses raw utilities too: no role class outside the scopes (tier-*, material-*, relief-*,
  // text-chrome, caret, scope, light, dark, prose, bg-page), except on the role class list, which shows each one; and no class a release removed, which would do nothing.
  {
    const roleSet = new Set(JSON.parse(readFileSync(join(root, "packages/core/generated/classes.manifest.json"), "utf8")).classes.filter((c) => c.role).map((c) => c.class));
    const retired = JSON.parse(readFileSync(join(root, "packages/core/generated/nowind.manifest.json"), "utf8")).retired.classes;
    const scopeClass = (c) => /^(tier|material|relief)-/.test(c) || ["text-chrome", "caret", "scope", "light", "dark", "prose", "bg-page"].includes(c);
    const chrome = [...pages, ...["agent-chat", "a2ui", "bridge", "geometry", "studio", ""].map((d) => join(root, "apps", "playground", d, "index.html")),
      ...["apps/docs/shared/site.js", "apps/docs/shared/class-filter.js", "apps/docs/shared/component-nav.js", "apps/docs/shared/theme-lab.js", "apps/playground/a2ui/demo.js", "apps/playground/bridge/demo.js", "apps/playground/agent-chat/chat.js", "apps/playground/agent-chat/markdown.js", "apps/playground/geometry/jig.js", "apps/playground/studio/studio.js"].map((f) => join(root, f))]
      .filter((f) => existsSync(f) && !f.endsWith(join("docs", "roles.html")));
    for (const file of chrome) {
      const text = pageText(file);
      const bad = new Set(), was = new Set();
      for (const m of text.matchAll(/class(?:Name)?\s*=\s*"([^"]*)"/g))
        for (const t of m[1].split(/\s+/)) { const b = t.split(":").pop(); if (roleSet.has(b) && !scopeClass(b)) bad.add(b); if (Object.hasOwn(retired, b)) was.add(b); }
      for (const c of was) errors.push(`${rel(file)}: class ${c} was removed in ${retired[c].removedIn}, so it does nothing. Fix: write ${retired[c].use}.`);
      if (bad.size) errors.push(`${rel(file)}: role class ${[...bad].slice(0, 5).join(", ")} in the site's chrome. Fix: use the raw utility it stands for (fg-neutral-11 for fg-weak, a text-* step with weight and family for a type role, a space step for a level).`);
    }
  }

  // 5c. The docs' and the playground's own frames and rules (and the studio eval's report) take a border step the paint
  // contract allows a container or a rule, never step 4 (a fill's). A frame with no fill of its own shows the page,
  // which is step 3 in light mode, so it takes step 5: step 3 would not show there.
  const inDir = (dir, re) => readdirSync(join(root, dir), { recursive: true }).filter((n) => re.test(n)).map((n) => join(root, dir, n));
  for (const file of [product, ...readdirSync(join(root, "apps", "docs")).filter((n) => n.endsWith(".html")).map((n) => join(root, "apps", "docs", n)),
    ...inDir("apps/docs/build", /^(?:templates|component-[\w-]+)\.mjs$/),
    ...inDir("apps/playground", /\.(html|m?js)$/), ...inDir("evals", /\.mjs$/)]) {
    const off = pageText(file).match(/\bborder(-[a-z])?-neutral-4\b/);
    if (off) errors.push(`${rel(file)}: ${off[0]} on the site's own frame or rule. Fix: border-neutral-3, or border-neutral-5 on a step 3 fill (paintContract in packages/core/src/theme/theme.colors.manifest.json).`);
    // Docs use small frames too. The small radius in the eval report belongs to screenshots.
    const frame = rel(file).startsWith("apps/docs/") ? /\brounded-(?:sm|md)\b/ : /\brounded-md\b/;
    for (const [cls] of pageText(file).matchAll(/[^"`<>]*\bborder border-neutral-3\b[^"`<>]*/g))
      if (frame.test(cls) && !/(?<![\w:-])bg-/.test(cls)) errors.push(`${rel(file)}: border-neutral-3 on a frame with no fill, which is the page's own colour in light mode. Fix: border-neutral-5, or give the frame a fill.`);
  }

  // 5d. A docs example that holds a panel (step 0 or 1, a radius, no visible border or shadow) sits on the page, not on
  // a step 1 frame, where the panel would have no edge (ground in templates.mjs).
  {
    const dir = join(root, "apps", "docs", "docs");
    for (const n of existsSync(dir) ? readdirSync(dir).filter((n) => n.endsWith(".html")) : [])
      for (const part of readFileSync(join(dir, n), "utf8").split("<div data-example").slice(1)) {
        const html = part.split("<pre")[0], frame = /class="([^"]*)"/.exec(html);
        if (!/(?:^|\s)bg-neutral-1(?:\s|$)/.test(frame[1])) continue;
        const lost = [...html.slice(frame.index + frame[0].length).matchAll(/<(?!dialog\b)[a-z]+(?![^>]*\spopover\b)[^>]*?\sclass="([^"]*)"/g)].map((m) => m[1])
          .find((c) => /(?:^|\s)rounded-(?:md|lg|xl)(?:\s|$)/.test(c) && /(?:^|\s)bg-neutral-[01](?:\s|$)/.test(c) && /(?:^|\s)border-transparent(?:\s|$)/.test(c) && !/(?:^|\s)shadow-/.test(c));
        if (lost) errors.push(`apps/docs/docs/${n}: a panel (class="${lost.slice(0, 60)}") on an example frame of its own grey, so it has no edge. Fix: ground() in apps/docs/build/templates.mjs gives such an example the page's ground.`);
      }
  }

  // 6. Examples (component snippets, showcase blocks) use regular classes only; apps/docs/build/templates.mjs --lint lists any role class.
  try {
    execFileSync(process.execPath, [join(root, "apps", "docs", "build", "templates.mjs"), "--lint"], { cwd: root, encoding: "utf8", stdio: "pipe" });
  } catch (e) {
    const lines = String(e.stdout || "").split("\n").filter(Boolean);
    if (lines.length) errors.push(...lines);
    else {
      const report = String(e.stderr || e.message).trim().split("\n");
      const reason = report.find(line => /^\w*Error: /.test(line)) ?? report.at(-1);
      errors.push(`apps/docs/build/templates.mjs --lint failed: ${reason}`);
    }
  }

  // 6b. The page lint (templates.mjs --lint-file) passes a page written with recipes, expanding them to
  // their stacks, and still catches a real fault in one.
  {
    const dir = mkdtempSync(join(tmpdir(), "nowind-lintfile-"));
    try {
      const page = (inner) => `<!doctype html><html><body><main class="flex flex-col gap-6 p-6">${inner}</main></body></html>`;
      const good = page('<button class="btn btn-primary rounded-full"><span>Save</span></button><span class="badge badge-success"><span>Paid</span></span><button class="btn btn-sm btn-secondary"><span>Small</span></button><button class="icon-btn icon-btn-lg btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button><div class="field field-lg px-cap"><input aria-label="Name" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12"></div><div class="card"><p>Body</p></div>');
      const bad = page('<button class="btn btn-primary h-6"><span>Save</span></button>');
      const gap = page('<div class="flex border-b border-neutral-6" role="tablist"><button role="tab" aria-selected="true" class="inline-flex items-center h-8 px-cap gap-1 border-b-2 border-transparent selected:border-accent-1-8 bg-transparent fg-neutral-12 text-base font-medium rounded-none"><span>Profile</span></button></div>');
      writeFileSync(join(dir, "good.html"), good); writeFileSync(join(dir, "bad.html"), bad); writeFileSync(join(dir, "gap.html"), gap);
      const lint = (f) => { try { execFileSync(process.execPath, [join(root, "apps", "docs", "build", "templates.mjs"), "--lint-file", join(dir, f)], { cwd: root, encoding: "utf8", stdio: "pipe" }); return ""; } catch (e) { return (e.stdout || "") + (e.stderr || "") || "failed"; } };
      const g = lint("good.html"), b = lint("bad.html");
      if (g) errors.push(`templates.mjs --lint-file: rejects a correct page with recipes: ${g.split("\n")[0].slice(0, 200)}. Fix: expandRecipes in packages/tools/src/lint.browser.mjs.`);
      if (!/some sides only/.test(lint("gap.html"))) errors.push("templates.mjs --lint-file: passes a tab whose border-b-2 leaves the default border on its other sides. Fix: defaultsGapAudit in packages/tools/src/lint.browser.mjs must see the author's own classes.");
      if (!b) errors.push("templates.mjs --lint-file: passes a page whose btn also carries h-6. Fix: the page lint must expand recipes before the geometry rules run.");
      const packBody = '<main class="p-surface"><div class="p-md rounded-md border"><button class="inline-flex items-center h-7 px-cap rounded-3.5 border"><span>Save</span></button></div></main>';
      const links = (k) => k.map((x) => `<link rel="stylesheet" href="dist/nowind.${x}.min.css">`).join("");
      writeFileSync(join(dir, "packs.html"), `<!doctype html><html><head>${links(["roles"])}</head><body>${packBody}</body></html>`);
      writeFileSync(join(dir, "nopacks.html"), `<!doctype html><html><head></head><body>${packBody}</body></html>`);
      const pk = lint("packs.html");
      if (pk) errors.push(`templates.mjs --lint-file: rejects a page that links the roles pack and uses its classes: ${pk.split("\n")[0].slice(0, 200)}. Fix: pageLint and namedToNumeric in packages/tools/src/lint.browser.mjs.`);
      if (!/p-surface is in the roles pack, which this page doesn't link/.test(lint("nopacks.html"))) errors.push("templates.mjs --lint-file: passes a page that uses p-surface without linking the roles pack. Fix: the pack check in pageLint in packages/tools/src/lint.browser.mjs.");
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }

  // 7. The page lint's repository command (--lint-file) says so and exits 2 on a missing page or a folder, with no stack trace.
  for (const p of ["no-such-page.html", "apps/docs"]) {
    let code = 0, out = "";
    try { out = execFileSync(process.execPath, [join(root, "apps", "docs", "build", "templates.mjs"), "--lint-file", join(root, p)], { cwd: root, encoding: "utf8", stdio: "pipe" }); }
    catch (e) { code = e.status; out = String(e.stdout || "") + String(e.stderr || ""); }
    if (code !== 2 || !out.includes("nothing checked")) errors.push(`apps/docs/build/templates.mjs --lint-file ${p}: exits ${code}, not 2 with "nothing checked". Fix: --lint-file in apps/docs/build/templates.mjs.`);
  }

  // 8. Every playground project (apps/playground/{id}) has a session, gateway and context that pass their JSON Schemas
  // (apps/playground/schemas) and agree with each other, and a replay that parses.
  const pg = join(root, "apps", "playground");
  if (existsSync(pg)) {
    const schema = (n) => JSON.parse(readFileSync(join(pg, "schemas", `${n}.schema.json`), "utf8"));
    for (const id of readdirSync(pg).filter((n) => n !== "schemas" && statSync(join(pg, n)).isDirectory())) {
      const dir = join(pg, id), where = `apps/playground/${id}`;
      if (!existsSync(join(dir, "session.json"))) continue;  // a demo without an agent has no agent files to check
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
        // Every attached source fits its maxChars: a cut source loses its end (the catalog's widgets come last).
        const probe = `import { createPlaygroundGateway } from ${JSON.stringify(join(root, "apps", "playground", "playground-gateway.mjs"))};
const h = createPlaygroundGateway(${JSON.stringify(root)}), cut = [];
for (const s of ${JSON.stringify(session.context?.sources ?? [])}) await h({ method: "GET", url: "/api/playground/${id}/context?source=" + s, headers: { host: "x" } }, { writeHead() {}, setHeader() {}, end(b) { const j = JSON.parse(b); if (j.cut) cut.push(s); } });
console.log(cut.join(" "));`;
        try {
          const cut = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
          for (const s of cut ? cut.split(" ") : []) errors.push(`${where}: context source ${s} is longer than its maxChars, so the agent never sees its end. Fix: raise maxChars in ${session.connection.context} or shorten its projection in apps/playground/playground-agent.mjs.`);
        } catch (e) { errors.push(`${where}: the gateway couldn't project the context (${e.message.split("\n")[0]}).`); }
      }
      const replay = join(dir, session.connection?.replay ?? "replay.jsonl");
      if (!existsSync(replay)) errors.push(`${where}: no replay at ${session.connection?.replay}. Fix: record one, so the demo works where no gateway answers.`);
      else readFileSync(replay, "utf8").split("\n").filter(Boolean).forEach((line, i) => {
        try {
          const t = JSON.parse(line);
          if (typeof t.prompt !== "string" || !Array.isArray(t.events) || t.events.some((e) => !["step", "delta", "ui", "complete", "error"].includes(e.type))) throw new Error("each line is {prompt, events: [{type: step|delta|ui|complete|error}]}");
          if (session.a2ui) for (const e of t.events.filter((x) => x.type === "ui")) {
            const cat = JSON.parse(readFileSync(join(dir, session.a2ui.catalog), "utf8"));
            const problems = [];
            for (const msg of e.messages) {
              validate(msg, cat.$defs.Message, `surface ${e.surfaceId}`, problems, "", cat);
              for (const c of msg.updateComponents?.components || []) validate(c, cat.components[c.component] || { const: "a catalog component" }, `${e.surfaceId}/${c.id}`, problems, "", cat);
            }
            if (problems.length) throw new Error(`its surface doesn't pass the A2UI catalog: ${problems[0]}`);
          }
        } catch (e) { errors.push(`${where}/${session.connection.replay}: line ${i + 1}: ${e.message}.`); }
      });
    }
  }
  // 9. The playground gateway's update_ui (apps/playground/playground-agent.mjs): updateShape sends back a data key
  // that is empty or names an object's prototype; mergeSurface escapes every other key into one path segment (a / or ~
  // in it included), takes a removed component out of its parent's children and sets each data key.
  {
    const probe = `import { updateShape, mergeSurface } from ${JSON.stringify(join(root, "apps", "playground", "playground-agent.mjs"))};
const base = { surfaceId: "s", components: [{ id: "root", component: "Column", children: ["a"] }, { id: "a", component: "Text", text: "A" }], data: { x: 1 } };
const bad = ['{"__proto__":{"polluted":1}}', '{"constructor":1}', '{"":1}'].map((d) => updateShape({ surfaceId: "s", data: JSON.parse(d) }).length);
const good = { surfaceId: "s", remove: ["a"], data: { y: 2, "a/b": 3, "__proto__/polluted": 4, "c~1": 5 } };
const merged = updateShape(good).length ? null : mergeSurface(base, good);
console.log(JSON.stringify([bad, merged?.components.map((c) => c.id + ":" + (c.children || []).join()), merged?.data, {}.polluted === undefined]));`;
    const want = JSON.stringify([[1, 1, 1], ["root:"], { x: 1, y: 2, "a/b": 3, "__proto__/polluted": 4, "c~1": 5 }, true]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8" }).trim();
      if (got !== want) errors.push(`apps/playground/playground-agent.mjs: update_ui's shape check or merge is off (${got}, not ${want}). Fix: updateShape, so a data key that is empty or names a prototype (__proto__, constructor, prototype) goes back to the model as a problem, and mergeSurface, so each other key is escaped into one path segment (escapeKey in packages/a2ui/src/kernel.js), a removed component leaves its parent's children and each data key is set.`);
    } catch (e) { errors.push(`apps/playground/playground-agent.mjs: update_ui's shape check or merge couldn't run (${e.message.split("\n")[0]}).`); }
  }
  // 10. The changelog page's reader (read_releases, apps/docs/build/templates.mjs): an indented line goes on with the
  // bullet above it, an indented bullet nests under it, and a bullet's bold name is escaped and shows code as code,
  // an asterisk in it included. A bold that never closes is read as text, at once: a build that waits on it hangs a release.
  {
    const text = "# Changelog\n\n## 1.0.0 (2026-01-01)\n\nIntro.\n\n- **The `a` <b>\n  name.** one\n  two\n  - three\n    four\n- five\n- **`p-*` and `m-*`:** six **`q-*`**\n- **A ` b.** c\n- **Open " + "`a` ".repeat(60) + "\n";
    const probe = `import { read_releases } from ${JSON.stringify(join(root, "apps", "docs", "build", "templates.mjs"))}; console.log(JSON.stringify(read_releases(${JSON.stringify(text)})));`;
    const want = JSON.stringify([["1.0.0", "2026-01-01", true, ["Intro."], [[null, [["The <code>a</code> &lt;b&gt; name.", "One two", ["three four"]], [null, "five", []], ["<code>p-*</code> and <code>m-*</code>", "Six <strong><code>q-*</code></strong>", []], ["A ` b.", "C", []], [null, `**Open ${"<code>a</code> ".repeat(60).trim()}`, []]]]]]]);
    try {
      const got = execFileSync("node", ["--input-type=module", "-e", probe], { encoding: "utf8", stdio: "pipe", timeout: 20000 }).trim();
      if (got !== want) errors.push(`apps/docs/build/templates.mjs: read_releases reads a wrapped and a nested bullet as ${got}, not ${want}, so the changelog page misplaces them. Fix: read_releases.`);
    } catch (e) { errors.push(`apps/docs/build/templates.mjs: read_releases couldn't run (${e.code === "ETIMEDOUT" ? "stopped after 20 seconds: a pattern that tries every reading of a bold that never closes" : (e.stderr || e.message).split("\n").find((l) => /Error/.test(l)) || e.message.split("\n")[0]}).`); }
  }
  errors.push(...unitErrors(root, "tooling/checks/component-reference.test.mjs", until));
  errors.push(...unitErrors(root, "apps/docs/build/composition-reference.test.mjs", until));
  errors.push(...unitErrors(root, "apps/docs/build/reference-pages.test.mjs", until));
  // 10b. The chat feed's Markdown (apps/playground/agent-chat/markdown.js) draws each element as its unit tests say.
  errors.push(...unitErrors(root, "tooling/checks/markdown.test.mjs", until));
  // 10f. The chat (apps/playground/agent-chat/) keeps a person's words, and says what became of them, as its unit tests say.
  errors.push(...unitErrors(root, "tooling/checks/chat.test.mjs", until));
  // 10c. The playground gateway (apps/playground/playground-gateway.mjs) ends each chat answer as its unit tests say.
  errors.push(...unitErrors(root, "tooling/checks/gateway.test.mjs", until));
  // 10g. The preview server serves media files and byte ranges for playback and seeking.
  errors.push(...unitErrors(root, "tooling/checks/serve.test.mjs", until));
  // 10e. The Signals fixture's stream (apps/signals-prototype/) refuses what is cut short, out of order or too long, as its unit tests say.
  errors.push(...unitErrors(root, "apps/signals-prototype/tests/stream.test.mjs", until));
  // 10d. The studio's public server (apps/playground/server/) holds its limits as its unit tests say, and its bundle gathers.
  errors.push(...unitErrors(root, "tooling/checks/studio-server.test.mjs", until));
  try { execFileSync(process.execPath, [join(root, "apps/playground/server/bundle.mjs"), "/dev/null"], { encoding: "utf8", stdio: "pipe" }); }
  catch (e) { errors.push(`apps/playground/server/bundle.mjs: couldn't gather what the public server needs (${(e.stderr || e.message).split("\n").find((l) => /Error/.test(l)) || e.message.split("\n")[0]}).`); }
  // Its deploy is paid for, so it starts by hand and on main alone.
  {
    const file = ".github/workflows/studio-server.yml", yml = readFileSync(join(root, file), "utf8");
    const on = yml.match(/^on:[^\n]*\n((?:[ \t]+[^\n]*\n|\n)*)/m);
    if (on?.[0].replace(/\s+/g, " ").trim() !== "on: workflow_dispatch:") errors.push(`${file}: starts by something besides a person (workflow_dispatch alone); its answers are paid for.`);
    if (!/^    if: github\.ref == 'refs\/heads\/main'$/m.test(yml) || !/^    environment: cloudflare$/m.test(yml)) errors.push(`${file}: its job runs off main or outside the environment cloudflare.`);
  }
  // 11. The home page, and the chrome every page has (the header and footer) as a page in a section has it, the
  // section's link marked, pass the page lint but for the choices below, each made on purpose and found once on
  // a page: any other finding fails, and so does a line here that no longer names one.
  {
    const CHOICES = [
      ["figure text is text-lg", "font-extrabold", "the wordmark fits one control row"],
    ];
    // These exceptions apply only to the product proof, not the shared chrome or hand pages.
    const PRODUCT = [
      ["sets text-sm but has no kind", '<code class="block grow text-sm', "the starter file uses the code sample size"],
      ["sets text-sm but has no kind", '<code class="block text-sm', "the source panels use the code sample size"],
      ["sets text-sm but has no kind", '<code class="self-center font-mono text-sm', "the embed lines use the code sample size"],
      ["sets text-sm but has no kind", '<code class="text-sm font-mono', "the token line uses the code sample size"],
      ["sets text-sm but has no kind", "<figcaption ", "the theme comparison labels are captions"],
      ["sets text-sm but has no kind", '<span class="bg-neutral-12 fg-neutral-1 rounded-md text-sm', "the copy status is supporting text"],
      ["body text is text-lg", '<p class="mt-6 fg-neutral-11', "the product introduction leads the page"],
      ...["mt-2 text-sm", "mt-3 text-sm", "mt-4 text-sm", "text-sm fg-neutral-11 mt-3"].map((line) =>
        ["body text is text-sm", '<p class="' + line, "preview hints and source notes are supporting text"]),
      ["card: padding p-3", "shadow-md border border-neutral-3", "the small preview shares the code samples’ inset"],
      ["control: corner rounded-inner", "pressed:shadow-sm", "each swatch sits inside the segmented picker"],
      ["figure text is text-base", "<h1 ", "the responsive product heading sets its display size in home.css"],
      ...["corner rounded-lg", "gap gap-3", "padding p-3"].map((step) =>
        ["item in a control box: " + step, "flex h-full items-first-line", "the destination cards are standalone links with a shared inset"]),
      ["tab: padding px-0", "h-8 cursor-pointer", "the underline spans the tab label, with spacing on the tablist"],
      ["title text is text-base", '<h2 class="text-base font-medium"', "Accent labels a control"],
      ["title text is text-base", '<h3 class="text-base font-semibold"', "the two source captions label code"],
    ];
    const names = ([what, on]) => (p) => (p.startsWith(what) || p.startsWith("<") && p.includes(what)) && p.includes(on);
    const dir = mkdtempSync(join(tmpdir(), "nowind-chrome-"));
    const all = [];
    try {
      const inner = "apps/docs/components.html", text = readFileSync(join(root, inner), "utf8");
      const chrome = [...text.matchAll(/<!--nowind:(top|bottom)-->[\s\S]*?<!--\/nowind:\1-->/g)].map((m) => m[0]);
      if (chrome.length !== 2 || !chrome.join("").includes("aria-current")) errors.push(`${inner}: its chrome has ${chrome.length} marked parts, or no current link, so the page lint can't read it. Fix: the nowind:top and nowind:bottom markers, or name another page here.`);
      // Run the Search initializer so the page lint sees the dialog, filters and Close together.
      const site = readFileSync(join(root, "apps/docs/shared/site.js"), "utf8");
      const search = site.match(/^[\s\S]*?^\}\)\(\);/m)?.[0];
      const stub = { addEventListener() {}, querySelectorAll: () => [] };
      const dialog = { ...stub, setAttribute(name, value) { this[name] = value; }, querySelector: () => stub };
      const document = { ...stub, currentScript: { src: "https://example.org/site/shared/site.js" },
        createElement: tag => tag === "dialog" ? dialog : null, body: { append() {} } };
      runInNewContext(search, { document, URL });
      if (dialog["aria-label"] !== "Search Nowind" || !dialog.className || !dialog.innerHTML?.includes('aria-label="Close"')) {
        errors.push("apps/docs/shared/site.js: expected the Search dialog with its Close button for the page lint.");
      }
      const panel = `<dialog aria-label="Search Nowind" class="${dialog.className}">${dialog.innerHTML}</dialog>`;
      writeFileSync(join(dir, "chrome.html"), [...chrome, panel].join("\n"));
      const published = join(dir, "home.html");
      writeFileSync(published, files["index.html"]);
      for (const [where, file] of [["published home", published], ["apps/docs/index.html", join(root, "apps/docs/index.html")], [`${inner}'s chrome`, join(dir, "chrome.html")]]) {
        const r = spawnSync(process.execPath, [join(root, "packages", "tools", "src", "lint.mjs"), "--page", "--json", file], { cwd: root, encoding: "utf8" });
        const found = JSON.parse(r.stdout).problems.map((p) => p.slice(p.indexOf(": ") + 2)), seen = new Set();
        for (const p of found) {
          const c = (file === published ? [...PRODUCT, ...CHOICES] : CHOICES).find((x) => names(x)(p));
          if (c && !seen.has(c)) { seen.add(c); all.push(c); continue; }
          errors.push(`${where}: the page lint finds${c ? " again" : ""}: ${p.slice(0, 260)} Or, for a choice made on purpose, add it with its reason to CHOICES in tooling/checks/apps.mjs.`);
        }
      }
      for (const c of [...CHOICES, ...PRODUCT].filter((x) => !all.includes(x))) errors.push(`tooling/checks/apps.mjs: on the home page (apps/docs/index.html) and the chrome, the page lint no longer finds "${c[0]}" (${c[2]}). Fix: take it out of CHOICES.`);
    } catch (e) { errors.push(`apps/docs/index.html: the page lint couldn't run on it or the chrome (${e.message.split("\n")[0]}). Fix: packages/tools/src/lint.mjs.`); }
    finally { rmSync(dir, { recursive: true, force: true }); }
  }
  return errors;
}

// Each break: a name, the file it changes, the change, and a phrase the error it should cause contains.
export const BREAKS = [
  ["home page that breaks a rule of the page lint", "apps/docs/index.html", (s) => s.replace("text-lg state hover:border-neutral-7", "text-lg hover:bg-accent-1-4 hover:border-neutral-7"), "the page lint finds: <a> tints its fill"],
  ["header's current link that breaks a rule of the page lint", "apps/docs/components.html", (s) => s.replace('<a class="fg-neutral-12 no-underline font-medium"', '<a class="hover:bg-accent-1-4 fg-neutral-12 no-underline font-medium"'), "components.html's chrome: the page lint finds: <a> tints its fill"],
  ["second home page code block, which a listed choice would hide", "apps/docs/build/home.html", s => s.replace('<code class="text-sm font-mono">', '<code class="text-sm font-mono block">x</code><code class="text-sm font-mono">'), "the page lint finds again: <code"],
  ["home page choice that no longer applies", "apps/docs/build/home.html", s => s.replace('<code class="text-sm font-mono">', '<code class="font-mono">'), 'the page lint no longer finds "sets text-sm but has no kind"'],
  ["changelog page that ends a bold name at an asterisk in its code", "apps/docs/build/templates.mjs", (s) => s.replace("first.match(/^\\*\\*((?:`[^`]+`|[^*`]|`(?![^`]*`))+?)", "first.match(/^\\*\\*([^*]+?)"), "read_releases reads a wrapped"],
  ["chat link that goes anywhere", "apps/playground/agent-chat/markdown.js", (s) => s.replace("/^(https?:\\/\\/|mailto:)[^", "/^(\\w+:)[^"), "a link elsewhere is text"],
  ["chat Markdown that can't load", "apps/playground/agent-chat/markdown.js", (s) => s.replace("export const markdown", "const markdown"), "markdown.test.mjs: couldn't run"],
  ["chat that loses a message that wasn't answered", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (t === cur) { giveBack(); t.back = \"\"; }", ""), "a message that wasn't answered goes back in the box"],
  ["chat that writes over words typed since", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (!cur.back || !input || (input.value.trim() && input.value !== input.dataset.sample)) return;", "if (!cur.back || !input) return;"), "words typed since a message failed stay in the box"],
  ["chat that drops Continue when nothing came of it", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (open) o.hidden = false; else o.remove();", "o.remove();"), "Continue stays while an answer can still go on"],
  ["chat that puts Continue's words in the box", "apps/playground/agent-chat/chat.js", (s) => s.replace("words: fix || on ||", "words: fix ||"), "Continue stays while an answer can still go on"],
  ["chat silent on a cut answer", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (e.cut) goOn", "if (false) goOn"), "an answer cut at the length limit says so"],
  ["chat that takes a broken connection for the end", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (!view.ended && !ctrl.signal.aborted) throw", "if (false) throw"), "an answer that ends without its last word was broken off"],
  ["chat that forgets its talk on a reload", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (was?.history.length) restore(cur, was.history);", ""), "a reload keeps the talk"],
  ["chat that forgets an answer under way", "apps/playground/agent-chat/chat.js", (s) => s.replace("if (leaving && cur.turn)", "if (false)"), "a page left during an answer keeps what came"],
  ["chat that sends an answer too long for the server", "apps/playground/agent-chat/talk.js", (s) => s.replace('role === "assistant" ? endOf(content, chars) : content', "content"), "a long talk still gets its answer"],
  ["chat that forgets what goes beside a talk", "apps/playground/agent-chat/talk.js", (s) => s.replace("bytes - size({ ...beside, messages: [] })", "bytes"), "a talk fits in what each server takes, with what goes beside it"],
  ["chat that leaves out the answer to go on with", "apps/playground/agent-chat/talk.js", (s) => s.replace("if (got.length > 1 ||", "if (true ||"), "the end of an answer goes along when its question is too long"],
  ["chat that sends the public server more than it takes", "apps/playground/agent-chat/chat.js", (s) => s.replace("server ? talk.PUBLIC : talk.HERE", "talk.HERE"), "a long talk still gets its answer"],
  ["chat that sends while a word is composed", "apps/playground/agent-chat/talk.js", (s) => s.replace(" && !e.isComposing && e.keyCode !== 229", ""), "the Enter that ends a composed word doesn't send"],
  ["gateway silent on words cut at the length limit", "apps/playground/playground-agent.mjs", (s) => s.replace("cutOff ? { cut: true }", "false ? { cut: true }"), "complete says it was cut"],
  ["changelog page that hangs on a bold that never closes", "apps/docs/build/templates.mjs", (s) => s.replaceAll("|[^*`]|`(?![^`]*`))+", "|[^*])+"), "read_releases couldn't run (stopped after 20 seconds"],
  ["changelog page that misplaces a wrapped bullet", "apps/docs/build/templates.mjs", (s) => s.replace("item.push(`${item.pop()} ${line.trim()}`);", "cur[3].push(inline_md(line.trim()));"), "read_releases reads a wrapped"],
  ["page lint that crashes on a missing page", "apps/docs/build/templates.mjs", (s) => s.replace("const off = paths.filter((p) => !existsSync(p) || !statSync(p).isFile());", "const off = [];"), "--lint-file no-such-page.html: exits 1"],
  ["docs frame on a fill's step", "apps/docs/build/templates.mjs", (s) => s.replace("tier-product p-4 rounded-sm border border-neutral-3 bg-neutral-1", "tier-product p-4 rounded-sm border border-neutral-4 bg-neutral-1"), "border-neutral-4 on the site's own frame or rule"],
  ["docs example frame in its panel's grey", "apps/docs/docs/c-stat.html", (s) => s.replace('<div data-example id="live" class="', '<div data-example id="live" class="bg-neutral-1 '), "c-stat.html: a panel"],
  ["docs table's frame in the page's colour", "apps/docs/build/templates.mjs", (s) => s.replace("rounded-md border border-neutral-5 overflow-x-auto", "rounded-md border border-neutral-3 overflow-x-auto"), "border-neutral-3 on a frame with no fill"],
  ["playground script's frame on a fill's step", "apps/playground/geometry/jig.js", (s) => s.replace("border-t border-neutral-5", "border-t border-neutral-4"), "jig.js: border-neutral-4 on the site's own frame or rule"],
  ["studio eval report's frame on a fill's step", "evals/studio-judge.mjs", (s) => s.replace("border border-neutral-3", "border border-neutral-4"), "studio-judge.mjs: border-neutral-4 on the site's own frame or rule"],
  ["role class in an example", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?class="[^"]*?)\bp-6\b/, "$1p-surface"), "p-surface is a role class"],
  ["control without a border", "apps/docs/components.html", (s) => s.replace(/(<button[^>]*class="[^"]*\bh-8\b[^"]*?)(?<=\s)border(?=[\s"])/, "$1border-0"), "lacks a border width"],
  ["built-from slug that no entry has", "apps/docs/build/pattern_docs.mjs", (s) => s.replace('"components": ["card", "button", "text-field"]', '"components": ["card", "buton", "text-field"]'), "which no entry has"],
  ["recipe demo naming a size that doesn't exist", "apps/docs/build/templates.mjs", (s) => s.replace('class="btn btn-lg btn-secondary"', 'class="btn btn-xl btn-secondary"'), "btn-xl"],
  ["recipe demo whose field has the wrong side padding", "apps/docs/build/templates.mjs", (s) => s.replace('<div class="field ps-0 pe-cap">', '<div class="field px-1">'), "recipes fields"],
  ["recipe demo whose button icon has no cell", "apps/docs/build/templates.mjs", (s) => s.replace('btn-danger ps-0"><i class="icon ph ph-trash size-8 p-1.5 -ms-px">', 'btn-danger"><i class="icon ph ph-trash">'), "recipes buttons"],
  ["recipe demo whose field icon has no cell", "apps/docs/build/templates.mjs", (s) => s.replace('ph-envelope-simple fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i>\n      <input id="cv-email"', 'ph-envelope-simple fg-neutral-11" aria-hidden="true"></i>\n      <input id="cv-email"'), "the icon at its start isn't a cell"],
  ["recipe demo whose field has no side padding", "apps/docs/build/templates.mjs", (s) => s.replace('<div class="field px-cap"><input aria-label="Medium"', '<div class="field"><input aria-label="Medium"'), "no padding at its start"],
  ["control layout with a physical side", "apps/docs/build/templates.mjs", (s) => s.replace('const _FIELD = "flex items-center h-8', 'const _FIELD = "text-left flex items-center h-8'), "layouts stacked"],
  ["control layout off the geometry contract", "apps/docs/build/templates.mjs", (s) => s.replace('const _FIELD = "flex items-center h-8', 'const _FIELD = "flex items-center h-10'), "layouts stacked"],
  ["lint that reads a sized recipe as two sizes", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (sizes.some((z) =>", "if (false && sizes.some((z) =>"), "rejects a correct page with recipes"],
  ["entry without a release", "apps/docs/build/block_docs.mjs", (s) => s.replace('"slug": "hero", "since": "0.20.0",', '"slug": "hero",'), "since is"],
  ["playground session naming a missing context source", "apps/playground/agent-chat/session.json", (s) => s.replace(/("sources": \[\s*)"classes"/, '$1"clases"'), "isn't in the context file"],
  ["playground context source cut at its maxChars", "apps/playground/agent-chat/context.json", (s) => s.replace('"maxChars": 180000', '"maxChars": 90000'), "longer than its maxChars"],
  ["full-size control inside a table's frame", "apps/docs/build/pattern_docs.mjs", (s) => s.replace('class="inline-flex items-center justify-center h-7 rounded-3.5 state border border-transparent bg-danger-9', 'class="inline-flex items-center justify-center h-8 ps-1 pe-cap gap-1 rounded-sm state border border-transparent bg-danger-9'), "full-size control inside a table"],
  ["card spacing its text and controls at one text step", "apps/docs/build/block_docs.mjs", (s) => s.replace("border-transparent space-y-4", "border-transparent space-y-1"), "at one text step"],
  ["update_ui data key sent back when empty", "apps/playground/playground-agent.mjs", (s) => s.replace("if (!k || [", "if (["), "update_ui's shape check or merge is off"],
  ["update_ui data key merged as a path", "apps/playground/playground-agent.mjs", (s) => s.replace("path: `/${escapeKey(k)}`", "path: `/${k}`"), "update_ui's shape check or merge"],
  ["update_ui remove that leaves the id in its parent", "apps/playground/playground-agent.mjs", (s) => s.replace('.map((id) => ({ op: "remove", args: { id } }))', '.map((id) => ({ op: "move", args: { id, parent: null } })).slice(0, 0)'), "update_ui's shape check or merge is off"],
  ["gateway that calls a broken-off answer complete", "apps/playground/playground-agent.mjs", (s) => s.replace("...theirs(!budget && turn.error) }); failed = true; break; }", "}); }"), "an error partway through an answer is its only ending"],
  ["gateway silent on a drawing cut at the length limit", "apps/playground/playground-agent.mjs", (s) => s.replace('turn.cut ? "The answer', 'false ? "The answer'), "a drawing cut off at the length limit says so"],
  ["gateway that drops the drawings finished before the length limit", "apps/playground/playground-agent.mjs", (s) => s.replace("|| calls.length ?", "?").replace("|| unfinished)", ")"), "finished drawings are kept at the length limit, and the rest are drawn next"],
  ["studio check taking a component name from a prototype", "apps/playground/playground-agent.mjs", (s) => s.replace("entryOf(catalog.components, c.component)", "catalog.components[c.component]"), "the studio's check refuses a component named after an object's own workings"],
  ["gateway silent on an answer that only thought", "apps/playground/playground-agent.mjs", (s) => s.replace('words ? "" : "The answer', '"" && "The answer'), "an answer that only thought before the length limit says so"],
  ["public server that counts no visitor", "apps/playground/server/server.mjs", (s) => s.replace("had.asked >= each) return", "false) return"), "a visitor's answers stop at the limit, and another's don't"],
  ["public server that counts a call only after it", "apps/playground/server/server.mjs", (s) => s.replace('await store.put("spent", spent + most);', ""), "answers at once can't pass the day's dollars together"],
  ["public server that takes a missing limit for none", "apps/playground/server/server.mjs", (s) => s.replace('v === "none" ? Infinity', '!/^\\d+$/.test(v) ? Infinity'), "a missing key or limit refuses every answer"],
  ["public server open to any page", "apps/playground/server/server.mjs", (s) => s.replace("!origin || !allowed.includes(origin)", "false"), "another origin, or none, is refused before anything is counted"],
  ["public server that passes on the provider's words", "apps/playground/playground-agent.mjs", (s) => s.replace("if (budget && turn.error) turn.error = budget.excuse;", ""), "a call that broke off keeps its worst cost, and one refused costs nothing"],
  ["public server on a model with no price", "apps/playground/server/server.mjs", (s) => s.replace('model: "sonnet-5.6", thinking: "low"', 'model: "haiku-5.5", thinking: "off"'), "no price for"],
  ["public server deployed by a push", ".github/workflows/studio-server.yml", (s) => s.replace("  workflow_dispatch:\n", "  workflow_dispatch:\n  push:\n    branches: [main]\n"), "starts by something besides a person"],
  ["public server that ends the day over a repair", "apps/playground/server/server.mjs", (s) => s.replace('if (full === "visitor" && ask.repair) return', "if (false) return"), "a repair is counted beside the answers"],
  ["public server lifted by a pass short enough to guess", "apps/playground/server/server.mjs", (s) => s.replace("!pass || own.length < PASS_LENGTH", "!pass"), "a wrong pass, or one short enough to guess, lifts nothing"],
  ["a stream cut short read as a whole plan", "apps/signals-prototype/public/gateway.js", (s) => s.replace("if (size || next !== 4)", "if (size && next !== 4)"), "reader validates every frame and waits for EOF"],
  ["playground gateway off its schema", "apps/playground/agent-chat/gateway.json", (s) => s.replace('"adapter": "anthropic-messages"', '"adapter": "openai"'), "must be"],
  ["example style setting a property that isn't data", "apps/docs/build/examples-gallery.mjs", (s) => s.replace('<table class="w-full"', '<table class="w-full" style="left: 2px; --w: 1%"'), "style sets left"],
  ["small control beside full-size ones", "apps/docs/components.html", (s) => s.replace(/(<button [^>]*aria-label="Settings">.*?<\/button>)/, '$1<button class="size-6 p-0" aria-label="X"><i class="icon p-0.5 ph ph-x"></i></button>'), "sits beside larger controls"],
  ["padding beside an icon cell", "apps/docs/components.html", (s) => s.replace('h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-danger-9', 'h-8 ps-1 pe-cap rounded-sm state border border-transparent bg-danger-9'), "pads the side its icon cell already fills"],
  ["gap beside an icon cell", "apps/docs/components.html", (s) => s.replace('h-8 ps-0 pe-cap rounded-sm state border border-transparent bg-danger-9', 'h-8 ps-0 pe-cap gap-1 rounded-sm state border border-transparent bg-danger-9'), "puts a gap beside its icon cell"],
  ["a retired class in a playground script", "apps/playground/agent-chat/chat.js", (s) => s.replace("size-24", "size-feature"), "apps/playground/agent-chat/chat.js: class size-feature was removed in 1.0.0"],
  ["a retired class on a docs page", "apps/docs/components.html", (s) => s.replace("h-7 rounded-3.5 state", "control-sm rounded-3.5 state"), "class control-sm was removed in 1.0.0, so it does nothing. Fix: write h-7 px-3.5"],
  ["ladder corner off its height", "apps/docs/components.html", (s) => s.replace("h-7 rounded-3.5 state", "h-7 rounded-sm state"), "control sm: corner rounded-sm"],
  ["control link with the browser's underline", "apps/docs/components.html", (s) => s.replace(/(<a href="#" class="[^"]*?size-8[^"]*?) no-underline([^"]*" aria-label="Previous")/, "$1$2"), "keeps the browser's underline"],
  ["role class in the chrome", "apps/docs/shared/site.js", (s) => s.replace('"w-full max-w-text h-96', '"w-full max-w-measure h-96'), "role class max-w-measure in the site's chrome"],
  ["lint that reads a tab link as a plain control", "packages/tools/src/lint.browser.mjs", (s) => s.replace(' || toks.has("border-b-4")', ""), "no border width"],
  ["control with no border width", "apps/docs/components.html", (s) => s.replace("h-7 rounded-3.5 state border border-transparent", "h-7 rounded-3.5 state"), "no border width"],
  ["badge off the geometry contract", "apps/docs/components.html", (s) => s.replace(/(class="inline-flex items-center w-fit h-6 )px-2( rounded-full border)/, "$1px-4$2"), "badge: padding px-4"],
  ["two main buttons side by side", "apps/docs/build/component_docs.mjs", (s) => s.replace('border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer"><span>See the plans', 'border-transparent bg-neutral-12 fg-neutral-1 text-base font-medium cursor-pointer"><span>See the plans'), "2 primary buttons side by side"],
  ["toast off the geometry contract", "apps/docs/build/component_docs.mjs", (s) => s.replace("gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg", "gap-3 p-4 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg"), "toast: "],
  ["card off the geometry contract", "apps/docs/components.html", (s) => s.replace('<div class="p-6 rounded-md bg-neutral-0 border border-transparent', '<div class="p-6 rounded-sm bg-neutral-0 border border-transparent'), "card: corner rounded-sm"],
  ["class that doesn't exist", "apps/docs/components.html", (s) => s.replace("pressed:bg-neutral-12", "pressed:bg-neutral-13"), "class pressed:bg-neutral-13 is not in the bundle"],
  ["state variant without its attribute", "apps/docs/components.html", (s) => s.replace('<button aria-pressed="false" class="inline-flex items-center h-full px-cap', '<button class="inline-flex items-center h-full px-cap'), "pressed: variants without aria-pressed"],
  ["palette step off its job", "apps/docs/components.html", (s) => s.replace('<span class="text-sm fg-neutral-11">6 min read</span>', '<span class="text-sm fg-neutral-5">6 min read</span>'), "fg-neutral-5"],
  ["text on a solid off its contrast token", "apps/docs/components.html", (s) => s.replace("bg-danger-9 fg-danger-contrast", "bg-danger-9 fg-neutral-12"), "on-solid: fg-neutral-12"],
  ["table header off the size contract", "apps/docs/components.html", (s) => s.replace('<th class="text-start py-2 px-4 text-sm font-medium', '<th class="text-start py-2 px-4 font-medium'), "header text is text-base"],
  ["text off the size contract", "apps/docs/components.html", (s) => s.replace('<li class="flex items-center gap-3 text-base">', '<li class="flex items-center gap-3 text-sm">'), "body text is text-sm"],
  ["field box sized by padding", "apps/docs/components.html", (s) => s.replace(/<div class="flex items-center gap-1 h-8 ps-0 pe-(?:1|cap) rounded-sm border[^"]*">(\s*<i class="icon ph ph-magnifying-glass)/, '<div class="flex items-center py-3 ps-3 pe-4 gap-1 rounded-sm border bg-neutral-1">$1'), "a field box is sized by padding"],
  ["two classes set one property", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?<button class="[^"]*?)\brounded-sm\b/, "$1rounded-sm rounded-full"), "both set border-radius"],
  ["oval round marker", "apps/docs/components.html", (s) => s.replace(/size-6 p-0 shrink-0 rounded-full border-2/, "p-1 shrink-0 rounded-full border-2"), "so it is an oval"],
  ["control gap from the space scale", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?class="[^"]*?h-8 px-cap )/, "$1gap-xs "), "control: gap gap-xs"],
  ["control sized by padding", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?<button class="[^"]*?)\bh-8 px-cap\b/, "$1py-3 px-cap"), "<button> is sized by padding"],
  ["text padding at an icon edge", "packages/components/components/banner.json", (s) => s.replace('py-3 ps-3 pe-4 rounded-md bg-neutral-12', 'py-3 px-4 rounded-md bg-neutral-12'), "pads its icon edge like a text edge"],
  ["page CSS reusing a Nowind class", "apps/docs/specimen.html", (s) => s.replace(".spec-grid {", ".grid {"), "redefines .grid"],
  ["text trigger off the geometry contract", "apps/docs/build/component_docs.mjs", (s) => s.replace('<button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent', '<button class="inline-flex items-center gap-4 h-8 px-0 rounded-xs border-0 bg-transparent'), "text trigger: gap gap-4"],
  ["site text trigger without its corner", "apps/docs/docs/c-text-trigger.html", (s) => s.replace("h-8 px-0 rounded-xs border-0", "h-8 px-0 rounded-sm border-0"), "lacks rounded-xs"],
  ["class that doesn't exist in a role demo", "apps/docs/components.html", (s) => s.replace('relief-ground bg-neutral-1 border border-transparent space-y-4">', 'relief-ground bg-neutral-1 border border-transparent space-y-nope">'), "class space-y-nope is not in the bundle"],
  ["frame border step on a control", "apps/docs/components.html", (s) => s.replace("border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8", "border border-neutral-2 hover:border-neutral-7 focus-within:border-accent-1-8"), "border border-neutral-2 (borders take"],
  ["quiet text inside a chosen row", "apps/docs/components.html", (s) => s.replace('<i class="icon ph ph-file-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow">New document', '<i class="icon ph ph-file-plus size-8 p-1.5 -ms-px -me-1"></i><span class="grow fg-neutral-11">New document'), "inside an element that turns solid when chosen"],
  ["icon row with no alignment", "packages/components/components/callout.json", (s) => s.replace('flex items-first-line gap-1', 'flex gap-1'), "an icon leads a row of text with no alignment"],
  ["scroll-state variant with no container", "packages/components/components/callout.json", (s) => s.replace('flex items-first-line gap-1', 'flex items-first-line gap-1 stuck:shadow-sm'), "has no scroll-state container above it"],
  ["first-line row at another size", "packages/components/components/callout.json", (s) => s.replace('border-s-4 text-lg', 'border-s-4 text-base'), "items-first-line row text is text-base"],
  ["hover that keeps the text colour", "apps/docs/components.html", (s) => s.replace("fg-danger-11 hover:fg-danger-12", "fg-danger-11"), "keeps its text colour"],
  ["hover tint in place of state", "apps/docs/components.html", (s) => s.replace(/(md:col-span-9 min-w-0 flex flex-col gap-4">[\s\S]*?class="[^"]*?)\bstate\b/, "$1hover:bg-neutral-4"), "tints its fill with hover:/active: bg variants"],
  ["hover tint on a product card", "apps/docs/index.html", (s) => s.replace("text-lg state hover:border-neutral-7", "text-lg hover:bg-neutral-2"), "published home: the page lint finds: <a> tints its fill"],
  ["extra hover fill on Search Close", "apps/docs/shared/site.js", s => s.replace(/(<button\b[^>]*aria-label="Close"[^>]*class=")/, "$1hover:bg-neutral-3 "), "components.html's chrome: the page lint finds: <button> tints its fill"],
  ["Guide title outside the type scale", "apps/docs/build/templates.mjs", (s) => s.replace('text-lg font-semibold tracking-tight">Saturday', 'text-xl font-semibold tracking-tight">Saturday'), "guide section: title text is text-xl"],
  ["billing period the size of body text", "apps/docs/build/templates.mjs", (s) => s.replace('text-sm fg-neutral-11">Per month', 'text-base fg-neutral-11">Per month'), "type price: supporting text is text-base"],
  ["Color button without its height", "apps/docs/build/templates.mjs", (s) => s.replace('["Neutral", \'<button type="button" class="inline-flex items-center justify-center h-8', '["Neutral", \'<button type="button" class="inline-flex items-center justify-center'), "color Neutral: control: no height class"],
  ["unknown utility in reset comparison", "apps/docs/build/templates.mjs", (s) => s.replace('class="rounded-none">Save', 'class="rounded-unknown">Save'), "resets rounded-none: class rounded-unknown"],
  ["code frame shows a different field case", "apps/docs/build/field-reference.mjs", (s) => s.replace("source: first.sources.utilities", "source: cases.at(-1).sources.utilities"), "component families offer a measured example for every case"],
  ["standalone button requires the runtime", "packages/catalogs/dist/components.index.json", s => {
    const index = JSON.parse(s);
    index.items.find(x => x.kind === "component" && x.id === "button").load = ["a2ui"];
    return JSON.stringify(index);
  }, "component index loads A2UI only for primary examples that wire controls"],
  ["two component contracts claim a page", "packages/components/components/link.json", s => s.replace('"id": "link",', '"id": "link", "docs": "button",'), "Multiple component contracts claim Docs page button"],
  ...["text-trigger", "link", "toolbar", "context-menu"].map(slug => [slug + " loses its script flag", "packages/catalogs/dist/components.manifest.json", s => {
    const data = JSON.parse(s);
    const row = data.components.find(c => c.slug === slug);
    row.scripted = !row.scripted;
    return JSON.stringify(data);
  }, slug + " keeps its example, copyable code and catalog entry in sync"]),
  ["action options reorder their keys", "apps/docs/build/component-picker.mjs", s => s.replace("sample.options.map(item => ({ ...item }))", "sample.options.map(({ icon, ...item }) => ({ ...item, icon }))"), "Action menu preserves option key order in copied JSON"],
  ["fixed standalone Link size", "apps/docs/build/component-geometry.mjs", s => s.replace('parseFloat(token("--" + size))', "16"), "Link geometry follows the standalone type utility"],
  ["password field loses controls", "apps/docs/build/examples-fields.mjs", s => s.replace("measure, controls: true,", "measure, controls: false,"), "Setup and preview use the controls helper only where required"],
  ["split slot omitted from schema check", "apps/docs/build/field-reference.mjs", s => s.replace("&& !hasSlots", "&& !props.children && !props.actions"), "Split rejects HTML in either pane even without an explicit A2UI opt-out"],
  ["decorative Media card icon exposed", "apps/docs/build/component_docs.mjs", s => s.replace('aria-hidden="true" class="icon ph-light ph-mountains size-6"', 'class="icon ph-light ph-mountains size-6"'), "the static Media card hides the decorative icon"],
  ["preview skips the Pages homepage", "apps/playground/serve.mjs", s => s.replace('join(site, url)', 'join(site, url === "/" ? "/site/" : url)'), "the dev server serves the Pages homepage, redirects and published routes"],
  ["copied marker authorizes preview removal", "apps/playground/serve.mjs", s => s.replace("path !== dir || ", ""), "preview cleanup protects other servers and unmarked folders"],
  ["terminal close leaks a preview", "apps/playground/serve.mjs", s => s.replace(', "SIGHUP"', ""), "preview cleanup protects other servers and unmarked folders"],
  ["restart leaves an abandoned preview", "apps/playground/serve.mjs", s => s.replace("reclaimPreviews();", ""), "preview cleanup protects other servers and unmarked folders"],
  ["preview ignores root file replacements", "apps/playground/serve.mjs", s => s.replace('new Set(["LICENSE", "llms.txt", "index.html"])', 'new Set(["LICENSE", "index.html"])'), "the preview follows repeated atomic saves of root files"],
  ["wrong Docs audio MIME type", "apps/playground/serve.mjs", s => s.replace("audio/wav", "text/plain"), "Docs audio and video support full responses, HEAD and seeking"],
  ["A2UI entry includes a raw HTML slot", "apps/docs/build/field-reference.mjs", (s) => s.replace("if (item.a2ui !== false && !hasSlots)", "if (true)"), "copied A2UI entries use required catalog properties and omit HTML slots"],
  ["radio picker case off the size contract", "apps/docs/build/examples-choices.mjs", (s) => s.replace('text-base cursor-pointer"><input type="radio" name="doc-period"', 'text-sm cursor-pointer"><input type="radio" name="doc-period"'), "apps/docs/build/examples-choices.mjs form-controls Radio buttons: option label"],
  ["Markdown drops a component section", "apps/docs/docs/c-split-button.md", (s) => s.replace("## Geometry", "### Geometry"), "component pages and Markdown follow the same ordered sections"],
  ["code frame missing its fill", "apps/docs/build/templates.mjs", (s) => s.replace("rounded-sm border border-neutral-3 bg-neutral-2 overflow-hidden", "rounded-sm border border-neutral-3 overflow-hidden"), "templates.mjs: border-neutral-3 on a frame with no fill"],
  ["picker preview uses a fill step as its border", "apps/docs/build/component-picker.mjs", (s) => s.replace("p-4 rounded-sm border border-neutral-3 bg-neutral-1", "p-4 rounded-sm border border-neutral-4 bg-neutral-1"), "component-picker.mjs: border-neutral-4 on the site's own frame"],
  ["component variants missing their fill", "apps/docs/build/component-reference.mjs", (s) => s.replace("p-4 bg-neutral-1 border border-neutral-3 rounded-sm", "p-4 border border-neutral-3 rounded-sm"), "component-reference.mjs: border-neutral-3 on a frame with no fill"],
  ["local approval sent as an A2UI example", "apps/docs/build/field-reference.mjs", (s) => s.replace("item.a2ui !== false && ", ""), "Agent examples work without a controls import and keep local actions out of A2UI"],
  ["local media path copied outside Docs", "apps/docs/build/field-reference.mjs", (s) => s.replace("https://nowind.nonoun.io/site/shared/media/", "/site/shared/media/"), "media snippets point to published files in every copy format"],
  ["keyboard row dropped", "apps/docs/build/component-record.mjs", (s) => s.replace("entries(c.a11y).map", 'entries(c.a11y).filter(([key]) => key !== "keyboard").map'), "keyboard guidance covers static content as well as native and added controls"],
  ["component without an example module", "apps/docs/build/examples-status.mjs", (s) => s.replace('entry.slug === "badge"', 'entry.slug === "missing-badge"'), "Missing component examples for badge."],
  ["component with too few cases", "apps/docs/build/component_docs.mjs", s => s.replace("if (!Array.isArray(spec?.cases)", 'if (entry.slug === "badge") spec.cases.length = 2;\n  $&'), "Missing component examples for badge."],
  ["pattern Markdown loses the editing task", "apps/docs/docs/p-sign-in.md", s => s.replace("## Try a change", "### Try a change"), "composition pages share sections, copy and links with Markdown"],
  ["pattern table drops a nested slot", "apps/docs/build/composition-tree.mjs", s => s.replace('slot + ".child"', 'slot + ".wrong"'), "table cells retain slot identity and distinguish overrides from defaults"],
  ["pattern loses its approved introduction", "apps/docs/docs/p-pricing.html", s => s.replace("Use the same billing unit", "Use the wrong billing unit"), "approved introductions and example notes reach both reference formats"],
  ["catalog dependency points to the wrong page", "apps/docs/build/composition-tree.mjs", s => s.replace('contract.docs ?? component', 'contract.docs ?? "missing"'), "composition paths and dependencies match the catalog and agent index"],
  ["dashboard loses a header omission", "apps/docs/docs/b-dashboard.md", s => s.replace("Omitted · crumbs, share, more", "Omitted · crumbs"), "block embeds preserve overrides, omissions and local data"],
  ["radio groups shared by two instances", "apps/docs/build/composition-reference.mjs", s => s.replace('copy = prefix + value;', 'copy = value;'), "second copies keep local references and radio groups separate"],
  ["a copied chart points at the original tooltip", "apps/docs/docs/w-stocks.md", s => s.replace('interestfor="second-', 'interestfor="'), "copied widgets isolate their radio groups, tooltip targets and CSS anchors"],
  ["widget Markdown points to the editable tree for execution", "apps/docs/docs/w-metric.md", s => s.replace("packages/catalogs/dist/nowind.catalog.json", "packages/patterns/widgets/metric.json"), "composition paths and dependencies match the catalog and agent index"],
  ["copied chart reuses the original anchor", "apps/docs/docs/w-stocks.md", s => s.replace("--anchor: --second-doc-", "--anchor: --doc-"), "copied widgets isolate their radio groups, tooltip targets and CSS anchors"],
  ["a period matches all class rows", "apps/docs/shared/class-filter.js", s => s.replace("(?=.)", ""), "a bare period finds decimal classes and values through the URL filter"],
  ["inline text counted as its own block", "apps/docs/shared/site.js", s => s.replace('cs(k).display !== "inline"', 'true'), "layout checks distinguish inline text and hanging punctuation from block overflow"],
  ["a closing parenthesis hides real overflow", "apps/docs/shared/site.js", s => s.replace("if (rg.getBoundingClientRect().right <= edge) continue;", "continue;"), "layout checks distinguish inline text and hanging punctuation from block overflow"],
  ...["class-filter", "component-nav", "theme-lab"].map(script => [
    script + " script uses a role outside a scope", "apps/docs/shared/" + script + ".js",
    s => s + '\ndocument.body.className = "fg-weak";', script + ".js: role class fg-weak in the site's chrome",
  ]),
  ["breaking jump links contain links", "apps/docs/build/templates.mjs", s => s.replace('const topic = (name ||', 'const topic = text || (name ||'), "breaking links have unique targets and never contain another link"],
  ["Color loses the wrapping contrast class", "apps/docs/docs/colour.html", s => s.replace('<code class="wrap-anywhere">fg-accent-1-contrast', '<code>fg-accent-1-contrast'), "Color and Themes include the published accent steps"],
  ["widget preview stops stacking", "apps/docs/docs/w-calendar.html", s => s.replace('data-example class="tier-product overflow-x-auto">\n<div class="flex flex-col gap-6">', 'data-example class="tier-product overflow-x-auto">\n<div class="flex flex-row gap-6">'), "composition pages share sections, copy and links with Markdown"],
  ["large metric loses its chart gap", "apps/docs/docs/w-metric.html", s => s.replace('<div class="flex flex-col gap-4" data-nw-layout="column"><div class="flex flex-col gap-0 px-6" data-nw-layout="column">', match => match.replace("gap-4", "gap-0")), "large Metric separates the average from the top tick"],
  ["Avatar picture lacks its fallback helper", "apps/docs/build/examples-graphics.mjs", s => s.replace("controls: true,", "controls: false,"), "Avatar adds the controls helper only to the picture"],
  ["copied anchor gets a second prefix", "apps/docs/build/composition-reference.mjs", s => s.replace('anchor.startsWith(prefix)', 'false'), "anchor isolation handles either quote style and leaves isolated names alone"],
  ["only Docs anchor names get isolated", "apps/docs/build/composition-reference.mjs", s => s.replace('--([\\w-]+)', '--(doc-[\\w-]+)'), "second copies isolate CSS anchor names beyond Docs widgets"],
  ["copy collides with an authored anchor", "apps/docs/build/composition-reference.mjs", s => s.replace('names.some(name => name.startsWith(prefix))', 'false'), "copies isolate authored second-prefixed anchors without rewriting code or labels"],
  ["Icon button loses its toolbar wiring", "apps/docs/build/component_docs.mjs", s => s.replace('${TOOLBAR_SCRIPT}', '${CONTROLS_SCRIPT}'), "Icon button needs controls only in its toolbar example"],
  ["every Agent toolbar button becomes a Tab stop", "apps/docs/build/examples-conversation.mjs", s => s.replace('button === active ? 0 : -1', 'button === active ? 0 : 0'), "Agent toolbars share local keyboard behavior in live and copied examples"],
  ["App shell loses message navigation", "apps/docs/build/block_docs.mjs", s => s.replace('${AGENT_TOOLBARS}', ''), "App shell wires Message actions in the preview and both copies"],
  ["self-closing anchor skips isolation", "apps/docs/build/composition-reference.mjs", s => s.replace('if (tag.startsWith', 'if (tag.endsWith("/>") || tag.startsWith'), "self-closing anchors stay isolated on a second pass and publish without metadata"],
  ["model list opens without moving focus", "apps/docs/build/examples-conversation.mjs", s => s.replace('if (menu.matches(":popover-open")) focusSelected();', 'if (menu.matches(":popover-open")) return;'), "Composer and Agent sessions focus the selected model and let Tab leave"],
  ["widget preview adds a second frame", "apps/docs/docs/w-calendar.html", s => s.replace('data-example class="tier-product overflow-x-auto"', 'data-example class="tier-product p-4 overflow-x-auto"'), "composition pages share sections, copy and links with Markdown"],
  ["Site map view icon requires the CDN", "apps/docs/docs/site-map.html", s => s.replace(/(data-map-view="tiles"[^>]*><span [^>]*>)<svg [^>]*>[\s\S]*?<\/svg>/, '$1<i class="ph ph-squares-four"></i>'), "Site map keeps the result count with search and names both view buttons"],
  ["Site map loses the live count", "apps/docs/docs/site-map.html", s => s.replace('role="status" data-map-count', 'data-map-count'), "Site map keeps the result count with search and names both view buttons"],
  ["legacy palette fragment lost", "apps/docs/docs/palette-seeds.html", s => s.replace('id="theme-harbor"', 'id="lost-harbor"'), "Palette seeds offers every Night Shift poster in one editor"],
  ["missing Night Shift theme choice", "apps/docs/docs/palette-seeds.html", s => s.replace('data-theme-pick="relay"', 'data-theme-pick="unknown"'), "Palette seeds offers every Night Shift poster in one editor"],
  ["Tab traps focus in compact Search", "apps/docs/shared/site.js", s => s.replace(' && !compact.getClientRects().length', ''), "Search leaves both Tab directions to the browser when the compact filter is visible"],
  ["missing Search hover border", "apps/docs/shared/site.js", s => s.replace("hover:border-neutral-7 focus-within:border-accent-1-8", "focus-within:border-accent-1-8"), "Search field shows a neutral hover border and keeps its focus border"],
  ["Optional fonts relies on the section ID", "apps/docs/build/home.css", s => s.replace("[data-home-fonts]", "#link summary"), "Optional fonts uses the accent on hover"],
  ["neutral Optional fonts hover", "apps/docs/build/home.html", s => s.replace(/(<summary [^>]*?)hover:fg-accent-1-11([^>]*>Optional fonts)/, "$1hover:fg-neutral-12$2"), "Optional fonts uses the accent on hover"],
  ["Search input loses standard corners", "apps/docs/shared/site.js", s => s.replace(/(<label [^>]*?)\brounded-sm\b(?=[^>]*>\s*<i [^>]*ph-magnifying-glass)/, "$1rounded-full"), "Search input and compact filter use the standard field geometry and type"],
  ["solid compact Search filter", "apps/docs/shared/site.js", s => s.replace(/(<select aria-label="Filter"[^>]*?)bg-neutral-a2/, "$1bg-neutral-3"), "compact Search filter shows hover and focus borders on a translucent fill"],
  ["Site map count uses a fill step", "apps/docs/docs/site-map.html", s => s.replace(/(data-map-count[^>]*?)fg-neutral-11/, "$1fg-neutral-10"), "Site map count uses a text palette step"],
  ["Search drops focus when the filter disappears", "apps/docs/shared/site.js", s => s.replace("document.activeElement === compact || document.activeElement === document.body", "document.activeElement === compact"), "Search leaves both Tab directions to the browser when the compact filter is visible"],
  ["preview treats an edit during lookup as a staging failure", "apps/playground/serve.mjs", s => s.replace("if (staging || url", "if (dirty || url"), "the nonrecursive preview follows new and replaced directories"],
  ["preview trusts missing directory notifications", "apps/playground/serve.mjs", s => s.replace(/if \(!dirty && !directoryWatches\.some.*return;/, "if (!dirty) return;"), "the nonrecursive preview follows new and replaced directories"],
  ["nonrecursive preview watches only startup directories", "apps/playground/serve.mjs", s => s.replace(/  for \(const \{ watcher \} of directoryWatches\)[^\n]+\n  directoryWatches.length = 0;/, "  if (!directoryWatches.length)"), "the nonrecursive preview follows new and replaced directories"],
  ["slash ignores a just-closed Search dialog", "apps/docs/shared/site.js", s => s.replace(" || (!dialog.open && dialog.contains(active))", ""), "slash reopens closed Search during focus restoration and stays text in active fields"],
  ["older Search responses replace the current results", "apps/docs/shared/site.js", s => s.replace("if (current !== request) return;", ""), "only the latest Search request may update results or report a failure"],
  ["Search dialog loses its corners", "apps/docs/shared/site.js", s => s.replace("m-auto rounded-lg p-inset", "m-auto p-inset"), "components.html's chrome: the page lint finds: dialog: no corner class"],
  ["Search dialog loses its inset", "apps/docs/shared/site.js", s => s.replace("m-auto rounded-lg p-inset", "m-auto rounded-lg p-3"), "components.html's chrome: the page lint finds: dialog: padding p-3"],
  ["guide card points to the wrong page", "apps/docs/docs/docs-home.html", s => s.replace('href="palette-seeds.html" class="flex items-start', 'href="themes.html" class="flex items-start'), "every feature guide has an overview link and a search entry"],
  ["widget loses its search kind", "apps/docs/shared/search.json", s => s.replace('"docs/w-weather.html", "Widget"', '"docs/w-weather.html", "Block"'), "the search index lists each widget with its summary"],
  ["Docs accepts an unknown slug", "apps/docs/build/templates.mjs", s => s.replace('if (!title) throw new Error("Unknown Docs', 'if (false) throw new Error("Unknown Docs'), "unknown Docs slugs fail before navigation renders"],
  ["a core role names the wrong pack", "apps/docs/docs/roles.html", s => s.replace('id="class-scope" data-row data-pack="core"', 'id="class-scope" data-row data-pack="roles"'), "each class appears at its manifest target with its stylesheet"],
  ["spacing sample has the wrong width", "apps/docs/docs/type-space.html", s => s.replace("block h-2 w-1 bg-accent-1-9", "block h-2 w-2 bg-accent-1-9"), "type and space samples follow the generated scales"],
  ["missing accent alpha step", "apps/docs/docs/colour.html", s => s.replaceAll("--colors-crimson-a12", "--colors-crimson-a11"), "Color and Themes include the published accent steps"],
  ["local accent omits scope", "apps/docs/docs/colour.html", s => s.replace('add the <code>scope</code> class', 'add the <code>palette</code> class'), "Color and Themes include the published accent steps"],
  ["missing release jump", "apps/docs/docs/changelog.html", s => s.replace(/href="#v([0-9-]+)">([0-9.]+)<\/a>/g, 'href="#wrong">$2</a>'), "every release has a dated entry and a jump link"],
  ["inline path loses break opportunities", "apps/docs/build/templates.mjs", s => s.replace('join("<wbr>")', 'join("")'), "inline paths offer breaks in WebKit and copied code stays intact"],
  ["authored marker blocks isolation", "apps/docs/build/composition-reference.mjs", s => s.replace('if (tag.startsWith', 'if (tag.includes("data-nw-anchor-copy") || tag.startsWith'), "authored marker attributes do not bypass anchor isolation"],
  ["textarea body gets rewritten", "apps/docs/build/composition-reference.mjs", s => s.replace('style|textarea|title', 'style|title'), "second copies update textarea targets without rewriting the sample inside"],
  ["Escape propagates to the floating panel", "apps/docs/build/examples-conversation.mjs", s => s.replace('if (event.key === "Escape")', 'if (false)'), "Composer and Agent sessions focus the selected model and let Tab leave"],
  ["Shift+Tab traps focus on the open trigger", "apps/docs/build/examples-conversation.mjs", s => s.replace('if (event.shiftKey) return menu.hidePopover();', ''), "Composer and Agent sessions focus the selected model and let Tab leave"],
  ["selection leaves the old model label", "apps/docs/build/examples-conversation.mjs", s => s.replace('textContent = option.dataset.value;', 'textContent = "Fast";'), "Composer and Agent sessions focus the selected model and let Tab leave"],
  ["SVG link points at the original", "apps/docs/build/composition-reference.mjs",
    s => s.replace(' || name === "xlink:href"', ''), "copy prefixes ignore prose and preserve SVG and empty fragment links"],
  ["copied dialog command targets the first instance", "apps/docs/build/composition-reference.mjs",
    s => s.replace('|commandfor|', '|'), "copied commands and descriptions resolve local IDs across whitespace"],
  ["copied attribute names become case sensitive", "apps/docs/build/composition-reference.mjs",
    s => s.replace('name.toLowerCase()', 'name'), "copied inputs preserve attribute case and unquoted values"],
  ["copied SVG paint targets the first instance", "apps/docs/build/composition-reference.mjs",
    s => s.replace('id && ids.has(id)', 'false'), "copied CSS and SVG URLs point to local definitions"],
  ["flow points into the original example", "apps/docs/build/composition-reference.mjs",
    s => s.replace('|flowto|', '|'), "copies keep flow targets, named maps and disclosure groups local"],
  ["copied image targets the original map", "apps/docs/build/composition-reference.mjs",
    s => s.replace('? maps : ids', '? ids : ids'), "copies keep flow targets, named maps and disclosure groups local"],
  ["disclosure group spans both copies", "apps/docs/build/composition-reference.mjs",
    s => s.replace('(?:details|map)', 'map'), "copies keep flow targets, named maps and disclosure groups local"],
  ["encoded URL quotes hide a local fragment", "apps/docs/build/composition-reference.mjs",
    s => s.replace('if (!value.includes("&"))', 'if (true)'), "copies preserve encoded quotes around local fragment URLs"],
  ["style selectors target the original example", "apps/docs/build/composition-reference.mjs",
    s => s.replace('selectorIds(localUrls(css), ids, prefix)', 'localUrls(css)'), "copies isolate CSS ID selectors without changing colors or literal hashes"],
  ["copied map ignores equivalent numeric references", "apps/docs/build/composition-reference.mjs",
    s => s.replace('targets.has(text.slice(1))', 'targets.has(value.slice(1))'), "copied image maps match names by decoded value and preserve source spelling"],
  ["continued strings become CSS selectors", "apps/docs/build/composition-reference.mjs",
    s => s.replaceAll('\\\\[\\s\\S]', '\\\\.'), "continued CSS strings keep literal selectors and URLs"],
  ["CSS ignores HTML character references in IDs", "apps/docs/build/composition-reference.mjs",
    s => s.replace('ids.add(value)', 'ids.add(raw)'), "selectors and references match decoded IDs without decoding style text as HTML"],
  ["external URL becomes a selector", "apps/docs/build/composition-reference.mjs",
    s => s.replace('name?.toLowerCase() === "url"', 'false'), "external CSS URLs keep hashes and braces when a selector matches the fragment"],
  ["at-rule braces start a rule inside a condition", "apps/docs/build/composition-reference.mjs",
    s => s.replace("if (!selectors) {", "if (false) {"), "at-rule conditions preserve custom property data before real selectors"],
  ["custom property values become selectors", "apps/docs/build/composition-reference.mjs",
    s => s.replace("if (property &&", "if (false &&"), "CSS custom property blocks keep hashes while nested selectors still resolve"],
  ["percent encoded URL misses its definition", "apps/docs/build/composition-reference.mjs",
    s => s.replace("decodeURIComponent(id)", "id"), "CSS URLs resolve encoded local fragments and quoted parentheses"],
  ["CSS hex escapes consume only the carriage return", "apps/docs/build/composition-reference.mjs",
    s => s.replaceAll('\\r\\n|[ ', '[ '), "CSS hex escapes consume CRLF as a single terminator"],
  ["named references miss the equivalent image map", "apps/docs/build/composition-reference.mjs",
    s => s.replace('named.get(name)', 'undefined'), "named HTML references resolve in image maps and selectors without changing their spelling"],
  ["encoded quote must end in a semicolon", "apps/docs/build/composition-reference.mjs",
    s => s.replace('(?:;|(?![a-zA-Z\\d=]))', ';'), "SVG attribute URLs accept omitted quote terminators at HTML boundaries"],
  // Run the browser breaks wherever the component suite drives Chrome.
  ...(process.env.GITHUB_JOB === "gates" || process.env.NOWIND_CHROME ? [
    ["linked control audit ignores gap drift", "apps/docs/shared/site.js",
      s => s.replace("check(px(gap));", "check(want);"),
      "linked-spacing-examples-v1, native controls, recipes, contracts and rollback"],
    ["Escape closes the outer chat with the model list", "apps/docs/docs/p-floating-agent-session.md",
      s => s.replace('if (event.key === "Escape") {', 'if (event.key === "Escape") { trigger.closest("[popover]").hidePopover();'),
      "Floating agent session selects a model and closes its popovers in order"],
    ["Shift+Tab from the trigger enters the list instead of leaving", "apps/docs/docs/p-floating-agent-session.md",
      s => s.replace("if (event.shiftKey) return menu.hidePopover();", ""),
      "Floating agent session selects a model and closes its popovers in order"],
    ["Escape bubbles to the second floating chat", "apps/docs/docs/p-floating-agent-session.md",
      s => s.replace(/(### Second instance[\s\S]*?if \(event.key === "Escape"\) \{\s*event.preventDefault\(\);)\s*event.stopPropagation\(\);/, "$1"),
      "Floating agent session selects a model and closes its popovers in order"],
  ] : []),
];

// The chat's, the gateway's and the Signals fixture's unit tests are this suite's alone.
const OWN = [...CHECKERS, "tooling/checks/model-picker.test.mjs", "apps/docs/build/reference-pages.test.mjs", "apps/docs/build/composition-reference.test.mjs", "tooling/checks/component-reference.test.mjs", "apps/docs/build/component-actions.test.mjs", "apps/docs/build/field-reference.test.mjs", "apps/docs/build/home.mjs", "tooling/checks/markdown.test.mjs", "tooling/checks/chat.test.mjs", "tooling/checks/gateway.test.mjs", "tooling/checks/serve.test.mjs", "tooling/checks/studio-server.test.mjs", "apps/signals-prototype/tests/stream.test.mjs"];
export { OWN as CHECKERS };
export const SUITE = { name: "apps", file: join(repo, "tooling/checks/apps.mjs"), check, BREAKS, CHECKERS: OWN };

if (isMain(import.meta.url)) await main(SUITE);
