#!/usr/bin/env node
// The A2UI runtime's checks: its unit tests (packages/a2ui/test/a2ui.test.mjs), and the breaks that prove each can fail. Usage:
//   node packages/a2ui/test/check.mjs                     check this repository
//   node packages/a2ui/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/a2ui/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { join } from "node:path";
import { repo, CHECKERS as SHARED, collect, unitErrors, isMain, main } from "../../../tooling/checks/breaks.mjs";

const TESTS = "packages/a2ui/test/a2ui.test.mjs";
export const CHECKERS = [...SHARED, TESTS];

export function check(root, { until } = {}) {
  const errors = collect(until);
  errors.push(...unitErrors(root, TESTS, until));
  return errors;
}

// Each break: a name, the file it changes, the change, and the name of the test it fails.
export const BREAKS = [
  ["range handles that cross", "packages/a2ui/src/a2ui.js", (s) => s.replace("low.value = high.value;", ";"), "a range slider's handle stops at the other, and the fill and the values follow"],
  ["range handles stuck at an end", "packages/a2ui/src/a2ui.js", (s) => s.replace("(lo > 50 ? low : high)", "low"), "a range slider's handles at one end can be parted: the one with room lies on top"],
  ["palette key that leaves the old active result named", "packages/a2ui/src/a2ui.js", (s) => s.replace('o === next);\n    this.#active(wrap);', "o === next);"), "a palette's field names the result Down moves to"],
  ["palette naming a result its filter hides", "packages/a2ui/src/a2ui.js", (s) => s.replace('find((o) => !o.hidden && o.getAttribute("aria-selected")', 'find((o) => o.getAttribute("aria-selected")'), "a palette's field names no result its filter hides, and names it again when it shows"],
  ["palette click that leaves the old active result named", "packages/a2ui/src/a2ui.js", (s) => s.replace('?.behaviour === "palette") this.#active(wrap);', '?.behaviour === "palette") ;'), "a palette's field names the result clicked"],
  ["password key that changes only its own state", "packages/a2ui/src/a2ui.js", (s) => s.replace('field.type = on ? "text" : "password";', ""), "a password's key shows it, and hides it again"],
  ["redraw that drops the focus", "packages/a2ui/src/a2ui.js", (s) => s.replace("    focused?.();\n", ""), "a redraw keeps the focus on the same field"],
  ["old value written back by a redraw", "packages/a2ui/src/a2ui.js", (s) => s.replace("if (this._drawing) e.stopImmediatePropagation();", ""), "a value set while its field has the focus stays"],
  ["focus lost with its field", "packages/a2ui/src/a2ui.js", (s) => s.replace("return this.el.focus({ preventScroll: true, focusVisible: false });", "return;"), "a redraw that takes the focused field away"],
  ["number typed lost in a redraw", "packages/a2ui/src/a2ui.js", (s) => s.replace("(Number(next.value) === Number(typed) && !(typed && !next.value))", "false"), "a redraw keeps a number being typed"],
  ["number half typed lost in a redraw", "packages/a2ui/src/a2ui.js", (s) => s.replace("        next.replaceWith(active);\n", ""), "a redraw keeps a number being typed"],
  ["Enter lost from the catalog the bundle loads", "packages/catalogs/dist/nowind.catalog.runtime.json", (s) => s.replaceAll('"action":"enter"', '"action":"none"'), "Enter in a field sends its action"],
  ["Enter that ends a composed word sends", "packages/a2ui/src/a2ui.js", (s) => s.replace("|| e.isComposing || e.keyCode === 229 ", ""), "Enter in a field sends its action"],
  ["a password's key that sends its field's action", "packages/a2ui/src/a2ui.js", (s) => s.replace('if (this.contracts[node?.component]?.a2ui?.action === "enter") return;', ""), "the key that shows a password doesn't send"],
  ["password left showing when its form is sent", "packages/a2ui/src/a2ui.js", (s) => s.replace("?? []) reveal(key, false);", "?? []) ;"), "a form being sent hides a password that shows"],
  ["submenu closed with the focus left in it", "packages/a2ui/src/a2ui.js", (s) => s.replace("if (inside) openerOf(popup)?.focus();", ""), "Right opens a submenu and Left closes it, back on its item"],
  ["menubar left from a submenu to a menu's own items", "packages/a2ui/src/a2ui.js", (s) => s.replace("popupOf(b)?.contains(menu)", "popupOf(b)?.contains(menu) && !popupOf(b).querySelector('[popover]')"), "in a menubar Left and Right move between menus, from a submenu too"],
  ["Space on a check that closes its menu", "packages/a2ui/src/a2ui.js", (s) => s.replace("if (!keep) closeMenus(item);", "closeMenus(item);"), "Space checks an item and leaves the menu open"],
  ["choice that clears no other", "packages/a2ui/src/a2ui.js", (s) => s.replace("show(x, x === item);", "if (x === item) show(x, true);"), "a choice clears the others between the same rules, and no other check"],
  ["choice that reaches past its rules", "packages/a2ui/src/a2ui.js", (s) => s.replace("run.slice(from, to < 0 ? undefined : to)", "run"), "a choice clears the others between the same rules, and no other check"],
  ["press that closes the submenu the pointer opened", "packages/a2ui/src/a2ui.js", (s) => s.replace("isOpen(popupOf(item))) e.preventDefault();", "false) e.preventDefault();"), "a press on an item whose submenu is open keeps it open"],
  ["Surface that forgets a menu's checks", "packages/a2ui/src/a2ui.js", (s) => s.replace('el.addEventListener("change", (e) => this.#checked(e));', ""), "a Surface's menu keeps a check in its options and sends it with the action, and opening a submenu sends nothing"],
  ["button that names a menu but opens none, kept from acting", "packages/a2ui/src/a2ui.js", (s) => s.replace('popupOf(e.target.closest("[aria-haspopup=menu]"))) return;', 'e.target.closest("[aria-haspopup=menu]")) return;'), "a button that names a menu but opens none still sends its action"],
  ["option under a check lost", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("!t.under && !t.check &&", "!t.under &&"), "a menu's option goes under the one it names, and one that names nothing or a check stays"],
  ["closed toast drawn again", "packages/a2ui/src/a2ui.js", (s) => s.replace("if (trail.has(id) || this._toasts.get(id) === 0)", "if (trail.has(id))"), "a toast with seconds closes when they have passed, and stays closed in a redraw"],
  ["toast sent again that stays closed", "packages/a2ui/src/a2ui.js", (s) => s.replace(" this._toasts.delete(node.id); }", " }"), "a toast that closed shows again when it is sent again, the same message as before"],
  ["toast that closes under the pointer", "packages/a2ui/src/a2ui.js", (s) => s.replace('t.matches(":hover, :focus-within")', "false"), "a toast's time stands still under the pointer, and a redraw doesn't start it again"],
  ["toast's action sent before it is closed", "packages/a2ui/src/a2ui.js", (s) => s.replace("    if (node) this._toasts.set(node.id, 0);\n    this.#press(e);", "    this.#press(e);\n    if (node) this._toasts.set(node.id, 0);"), "a toast is closed before its action is sent, so a redraw or the toast sent again finds it so"],
  ["toast with 0 seconds closed by another's clock", "packages/a2ui/src/a2ui.js", (s) => s.replace(" && Number(this.resolve(node.seconds)) > 0);", ");"), "a toast with 0 seconds stays beside one that closes"],
  ["clock left running for a deleted surface", "packages/a2ui/src/a2ui.js", (s) => s.replace('this.el.innerHTML = ""; this.#toasts(); return;', 'this.el.innerHTML = ""; return;'), "a deleted surface stops its toasts' clock"],
  ["toast's close button that sends its action", "packages/a2ui/src/a2ui.js", (s) => s.replace(", [data-close]", ""), "a toast's close button closes it and sends nothing; its action sends and closes it"],
  ["picture that failed left over the initials", "packages/a2ui/src/a2ui.js", (s) => s.replace('(e) => failed(e.target), true)', '(e) => failed(e.target))'), "a picture that can't load is taken away, before controls ran or after"],
  ["html from the data written as markup", "packages/components/lib/render.mjs", (s) => s.replace('drawn instanceof Markup ? drawn.html : "";', 'drawn instanceof Markup ? drawn.html : drawn || "";'), "an html in a table's rows or columns is never drawn as markup, literal or bound"],
  ["html beside a child that wins over it", "packages/components/lib/render.mjs", (s) => s.replace("{ ...value, html: new Markup(draw(value.child)) }", "{ html: new Markup(draw(value.child)), ...value }"), "an html beside a child gives way to the component, literal or bound"],
  ["missing child's id written as markup", "packages/a2ui/src/a2ui.js", (s) => s.replace("Missing ${esc(id)}", "Missing ${id}"), "a child naming no component, or one with markup for an id, writes its id as text"],
  ["component's id written as markup", "packages/a2ui/src/a2ui.js", (s) => s.replace('data-a2ui-node="${esc(node.id)}"', 'data-a2ui-node="${node.id}"'), "a child naming no component, or one with markup for an id, writes its id as text"],
  ["bar drawn as nothing", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("{ html: new Markup(", "{ html: String("), "the catalog refuses an html in a cell and bound rows, and a component in a cell and a bar still draw"],
  ["component cells sorted as if empty", "packages/a2ui/src/a2ui.js", (s) => s.replace('(c.html instanceof Markup ? c.html.html : "")', '("")'), "a sorted table orders its component cells by their text"],
  ["Surface taking a component name from a prototype", "packages/a2ui/src/a2ui.js", (s) => s.replace("entryOf(this.catalog.components, node.component)", "this.catalog.components[node.component]"), "a component named after an object's own workings is refused, and the rest still draws"],
  ["kernel taking a component name from a prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("entryOf(catalog.components, c.component)", "catalog.components[c.component]"), "a component named after an object's own workings is refused, and the rest still draws"],
  ["renderTree taking a component name from a prototype", "packages/components/lib/render.mjs", (s) => s.replace("Object.hasOwn(contracts, node.component) ? contracts[node.component] : undefined", "contracts[node.component]"), "a component named after an object's own workings is refused, and the rest still draws"],
  ["bridge taking a component name from a prototype", "packages/a2ui/src/bridge.js", (s) => s.replace("entryOf(surface.catalog.components, node.component)", "surface.catalog.components[node.component]"), "act refuses a component named after an object's own workings"],
  ["prop name taken from a prototype", "packages/components/lib/schema.mjs", (s) => s.replace("entryOf(sch.properties, k)", "sch.properties?.[k]"), "a prop named after an object's own workings is refused as any unknown prop is"],
  ["class set taken from a prototype", "packages/components/lib/render.mjs", (s) => s.replace("Object.hasOwn(values, value) ? values[value]", "true ? values[value]"), "a bound value or path named after an object's own workings draws as any other text does"],
  ["bound path read from a prototype", "packages/components/lib/render.mjs", (s) => s.replace("|| !Object.hasOwn(o, k) ?", "?"), "a bound value or path named after an object's own workings draws as any other text does"],
  ["set reading a prop from a prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("clone(entryOf(c, k)) ?? null", "k in c ? clone(c[k]) : null"), "set, add and put refuse a prop named after an object's own workings, and the diff names it"],
  ["set giving a prop to the prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("else setOwn(c, k, clone(v));", "else c[k] = clone(v);"), "set, add and put refuse a prop named after an object's own workings, and the diff names it"],
  ["undo that loses a prop to the prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("setOwn(old, k, ", "((o, n, v) => { o[n] = v; })(old, k, "), "set, add and put refuse a prop named after an object's own workings, and the diff names it"],
  ["diff that loses a prop to the prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("setOwn(props, p, ", "((o, n, v) => { o[n] = v; })(props, p, "), "set, add and put refuse a prop named after an object's own workings, and the diff names it"],
  ["command name taken from a prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("!entryOf(OPS, op)", "!OPS[op]"), "a command named after an object's own workings is refused as unknown"],
  ["icon name taken from a prototype", "packages/components/lib/icons.mjs", (s) => s.replace("lookup && Object.hasOwn(lookup, iconKey(n, w))", "lookup"), "an icon named after an object's own workings keeps its font classes"],
  ["runtime reading / as the key \"\"", "packages/components/lib/render.mjs", (s) => s.replace('const pathKeys = (path) => (path === "/" ? [] : path.split("/").slice(1)).map(', 'const pathKeys = (path) => path.split("/").slice(1).map('), "the root path replaces and reads the whole data"],
  ["kernel refusing a root data update", "packages/a2ui/src/kernel.js", (s) => s.replace('if (path === undefined || path === "/") doc.data =', 'if (false) doc.data ='), "messages read a lone slash as the whole data"],
  ["kernel refusing a missing path", "packages/a2ui/src/kernel.js", (s) => s.replace('if (path === undefined || path === "/")', 'if (path === "/")'), "messages read a missing path as the whole data"],
  ["runtime root replace that clears before it reads", "packages/a2ui/src/a2ui.js", (s) => s.replace("const next = Object.entries(value);\n    for (const k of Object.keys(data)) delete data[k];", "for (const k of Object.keys(data)) delete data[k];\n    const next = Object.entries(value);"), "the root path replaces and reads the whole data"],
  ["runtime root taking a prototype's key", "packages/components/lib/render.mjs", (s) => s.replace('!Object.keys(value).some((k) => k === "" || UNSAFE.has(k))', "true"), "the root path refuses a value that isn't an object of safe keys"],
  ["runtime root taken by a path with no slash", "packages/a2ui/src/a2ui.js", (s) => s.replace('else if (path === "/" && rootValue(value))', "else if (rootValue(value))"), "a path with no slash isn't the root"],
  ["Surface taking a root value that isn't an object", "packages/components/lib/render.mjs", (s) => s.replace('if (path === "/" && !rootValue(value)) return [', "if (false) return ["), "a Surface reports a root value that isn't an object and keeps its data"],
  ["table cells sorted as plain text", "packages/components/lib/chart-geometry.mjs", (s) => s.replace("if (x !== null && y !== null) return x - y;", ""), "table cells sort by what they say: durations by length, figures by size"],
  ["runtime data path that reaches Object.prototype", "packages/components/lib/render.mjs", (s) => s.replace("!pathKeys(path).some((k) => UNSAFE.has(k))", "true"), "a data path never reaches an object's prototype"],
  ["WebMCP act applies a message the catalog rejects", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (!dryRun) for"), "act refuses a message the catalog rejects"],
  ["WebMCP act reports applied a data update the surface refuses", "packages/a2ui/src/bridge.js", (s) => s.replace("if (message.updateDataModel) errors.push(...dataUpdateErrors(message.updateDataModel));", ""), "act refuses a data update the Surface refuses, dryRun or not"],
  ["WebMCP dryRun applies its messages", "packages/a2ui/src/bridge.js", (s) => s.replace("if (!dryRun && ok) for", "if (ok) for"), "act with dryRun applies nothing"],
  ["kernel keeps a transaction's earlier steps when a later one is refused", "packages/a2ui/src/kernel.js", (s) => s.replace('if (errors.length) return { status: "refused", doc: start,', 'if (errors.length) return { status: "refused", doc: cur,'), "a transaction with a refused step changes nothing"],
  ["kernel never proposes", "packages/a2ui/src/kernel.js", (s) => s.replace("return n > limit ?", "return false ?"), "an agent's change over the limit is a proposal, applied on accept"],
  ["kernel data path reaches Object.prototype", "packages/a2ui/src/kernel.js", (s) => s.replace("(UNSAFE.has(k) ?", "(false ?"), "a data step never reaches an object's prototype"],
  ["kernel why cut inside a quoted value", "packages/a2ui/src/kernel.js", (s) => s.replace(`if (ch === '"') quote = true;\n    else if (ch === "{"`, `if (ch === "{"`), "a why starts after a quoted value that holds its mark"],
  ["kernel data undo that leaves the parent it made", "packages/a2ui/src/kernel.js", (s) => s.replace('const at = "/" + segments(a.path).slice(0, n + 1).join("/");', "const at = a.path;"), "undo of a data step takes away the parents it made or puts back what it replaced"],
  ["kernel paths dropping an empty key", "packages/a2ui/src/kernel.js", (s) => s.replace('path.split("/").slice(1))', 'path.split("/").filter(Boolean))'), "a data path's keys are JSON pointer segments, as the runtime reads them"],
  ["kernel path keys read without JSON pointer escapes", "packages/a2ui/src/kernel.js", (s) => s.replace('.map((s) => s.replace(/~1/g, "/").replace(/~0/g, "~"))', ""), "a data path's keys are JSON pointer segments, as the runtime reads them"],
  ["kernel drops a proposal it refused", "packages/a2ui/src/kernel.js", (s) => s.replace('if (r.status === "applied") this.proposals[n] = null;', "this.proposals[n] = null;"), "a proposal refused on accept stays, to accept again"],
  ["nowind-surface --write drops a file's other keys", "packages/a2ui/src/cli.mjs", (s) => s.replace("{ ...source, ...d }", "d"), "nowind-surface --write keeps a file's other keys"],
  ["nowind-surface folds two surfaces into one", "packages/a2ui/src/cli.mjs", (s) => s.replace("if (ids.size > 1) usage", "if (false) usage"), "nowind-surface exits 2 on a file of two surfaces and leaves it"],
  ["bridge wraps the surface before its tools register", "packages/a2ui/src/bridge.js", (s) => s.replace("catch (e) { unregister(); throw e; }", "catch (e) { throw e; }"), "a bridge that can't register every tool leaves the surface as it was"],
  ["kernel lint step that never runs", "packages/a2ui/src/kernel.js", (s) => s.replace("if (!errors.length && lint) {", "if (false) {"), "lint refuses a change that adds a composition problem and changes nothing"],
  ["kernel lint that refuses a problem the surface had", "packages/a2ui/src/kernel.js", (s) => s.replace("const had = new Map(found(start).map((f) => [f.key, new Set(f.parts)]));", "const had = new Map();"), "lint lets through a change beside a problem that was there"],
  ["nowind-surface ignores --lint", "packages/a2ui/src/cli.mjs", (s) => s.replace("lint: opts.lint });", "lint: false });"), "nowind-surface --lint exits 1 on a composition problem"],
  ["nowind-surface --mcp ignores --lint", "packages/a2ui/src/cli.mjs", (s) => s.replace("settings: opts.settings, lint: opts.lint }), {", "settings: opts.settings }), {"), "the MCP server refuses a composition problem with --lint"],
  ["navbar rule gone from composition", "packages/a2ui/src/kernel.js", (s) => s.replace("if (labelled.length > 1) add(", "if (false) add("), "lint refuses a change that adds a composition problem and changes nothing"],
  ["MCP plan that keeps its change", "packages/a2ui/src/mcp.mjs", (s) => s.replace("session.run(a.commands, { caller, plan: true })", "session.run(a.commands, { caller })"), "the MCP server runs, plans, prints, undoes and redoes on one session"],
  ["MCP reply to a notification", "packages/a2ui/src/mcp.mjs", (s) => s.replace("const reply = (body) => (msg.id === undefined ? null :", "const reply = (body) => (false ? null :").replace('if (msg.method.startsWith("notifications/") && msg.id === undefined) return null;', ""), "the MCP server gives a notification no reply"],
  ["nowind-surface --mcp that ignores --write", "packages/a2ui/src/cli.mjs", (s) => s.replace("save: opts.write ? save : undefined", "save: undefined"), "the MCP server saves each applied change with --write"],
  ["transition that leaves a removed data key", "packages/a2ui/src/kernel.js", (s) => s.replace("Object.hasOwn(a, k) ? { path: `/${escapeKey(k)}`, value: clone(a[k]) } : { path: `/${escapeKey(k)}` }", "{ path: `/${escapeKey(k)}`, value: clone(a[k]) ?? null }"), "a transition takes one surface to the other, and undo takes it back"],
  ["transition that keeps a removed component", "packages/a2ui/src/kernel.js", (s) => s.replace('...[...was.keys()].filter((id) => !now.has(id)).map((id) => ({ op: "remove", args: { id } })),', ""), "a transition takes one surface to the other, and undo takes it back"],
  ["data path printed bare", "packages/a2ui/src/kernel.js", (s) => s.replace("const showPath = (path) => (PLAIN_PATH.test(path) ? path : JSON.stringify(path));", "const showPath = (path) => path;"), "the data key a=b prints and parses to itself"],
  ["a why that keeps its newline", "packages/a2ui/src/kernel.js", (s) => s.replace('String(why).replace(/\\s+/g, " ").trim()', "String(why)"), "a why is one line of the script"],
  ["composition reading a bound path raw", "packages/a2ui/src/kernel.js", (s) => s.replace("const at = (path) => pathKeys(path).reduce(", 'const at = (path) => path.split("/").slice(1).reduce('), "composition reads a bound path's escaped key"],
  ["lint that compares a problem's quoted values", "packages/a2ui/src/kernel.js", (s) => s.replace("const had = new Map(found(start).map((f) => [f.key, new Set(f.parts)]));", "const had = new Map(found(start).map((f) => [f.text, new Set(f.parts)]));"), "lint knows a problem by its rule and subject, not its words"],
  ["kernel that throws on a children that isn't a list", "packages/a2ui/src/kernel.js", (s) => s.replace("const kidsOf = (c) => (Array.isArray(c.children) ? c.children : []);", "const kidsOf = (c) => c.children || [];"), "a children that isn't a list is refused, not thrown"],
  ["MCP that dies on a fault", "packages/a2ui/src/mcp.mjs", (s) => s.replace("if (msg !== undefined) try { out = handle(msg); } catch (e) {", "if (msg !== undefined) try { out = handle(msg); } finally {} if (false) {"), "the MCP server outlives a fault in a request"],
  ["MCP tool looked up through the prototype", "packages/a2ui/src/mcp.mjs", (s) => s.replace('typeof name !== "string" || !Object.hasOwn(tools, name)', "!tools[name]"), "the MCP server knows no tool by a prototype's name"],
  ["a quoted path that throws", "packages/a2ui/src/kernel.js", (s) => s.replace("try { path = JSON.parse(m[0]); } catch { fail(`data: the quoted path isn't a JSON string in: ${line}`); }", "path = JSON.parse(m[0]);"), "a quoted path that isn't a string is refused"],
  ["a bare path with a bracket taken", "packages/a2ui/src/kernel.js", (s) => s.replace('if (path.startsWith("/") && !PLAIN_PATH.test(path)) fail(', "if (false) fail("), "a bare path with a bracket is refused"],
  ["a binding printed bare whatever its path", "packages/a2ui/src/kernel.js", (s) => s.replace('typeof v.path === "string" && PLAIN_PATH.test(v.path) ?', 'typeof v.path === "string" ?'), "a binding to a path with a space prints so it runs again"],
  ["a data step that makes an empty top-level key", "packages/a2ui/src/kernel.js", (s) => s.replace('if (ks.length && ks[0] === "") fail(', "if (false) fail("), "a data step refuses an empty top-level key"],
  ["transition that carries an empty key", "packages/a2ui/src/kernel.js", (s) => s.replace('.map((k) => (k === "" ? fail("transition: an empty top-level data key has no path (/ is the root); name the key") : k))', ""), "a transition refuses an empty top-level key"],
  ["toMessages that carries an empty key", "packages/a2ui/src/kernel.js", (s) => s.replace('if (Object.hasOwn(doc.data || {}, "")) fail(', "if (false) fail("), "messages refuse an empty top-level key"],
  ["undo that drops a transaction it couldn't apply", "packages/a2ui/src/kernel.js", (s) => s.replace("const t = this.history.at(-1);", "const t = this.history.pop();"), "an undo that can't apply stays in the history"],
  ["a data value whose bracket swallows the why", "packages/a2ui/src/kernel.js", (s) => s.replace("  if (rest) tokens(rest.slice(1));", ""), "a value whose bracket never opened is refused"],
  ["lint that ignores the parts a problem counts", "packages/a2ui/src/kernel.js", (s) => s.replace(" || f.parts.some((p) => !had.get(f.key).has(p))", ""), "lint refuses a problem made worse"],
  ["lint that keys a problem by its parts' order", "packages/a2ui/src/kernel.js", (s) => s.replace('add("navbar-buttons", c.id, labelled.map((x) => x.id),', 'add("navbar-buttons", `${c.id} ${labelled.map((x) => x.id).join()}`, labelled.map((x) => x.id),'), "lint lets a problem be made smaller or reordered"],
  ["a bracket that closes nothing", "packages/a2ui/src/kernel.js", (s) => s.replace('if ((ch === "}" || ch === "]") && --depth < 0) fail(`a ${ch} closes nothing in: ${line}`);', 'if (ch === "}" || ch === "]") depth--;'), "a bracket that closes nothing doesn't swallow the why"],
  ["nowind-surface ignores --plan", "packages/a2ui/src/cli.mjs", (s) => s.replace("plan: opts.plan,", "plan: false,"), "nowind-surface --plan writes nothing"],
];

export const SUITE = { name: "a2ui", file: join(repo, "packages/a2ui/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
