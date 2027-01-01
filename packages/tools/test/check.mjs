#!/usr/bin/env node
// The tools package's checks: its unit tests (packages/tools/test/tools.test.mjs), and the breaks that prove each can fail. Usage:
//   node packages/tools/test/check.mjs                     check this repository
//   node packages/tools/test/check.mjs --self-test [--force] [--since <ref>]   break a copy each way BREAKS lists and confirm each is caught
//   node packages/tools/test/check.mjs --list-breaks       one line per break: suite, index, name, expected error, targets
// tooling/checks/check.mjs runs every suite; tooling/checks/breaks.mjs is the harness they share.
import { join } from "node:path";
import { repo, CHECKERS as SHARED, collect, unitErrors, isMain, main } from "../../../tooling/checks/breaks.mjs";

const TESTS = "packages/tools/test/tools.test.mjs";
export const CHECKERS = [...SHARED, TESTS];

export function check(root, { until } = {}) {
  const errors = collect(until);
  errors.push(...unitErrors(root, TESTS, until));
  return errors;
}

// Each break: a name, the file it changes, the change, and the name of the test it fails.
export const BREAKS = [
  ["lint that reads a sized recipe as two sizes", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (sizes.some((z) =>", "if (false && sizes.some((z) =>"), "the lint passes good.html"],
  ["purge reads a content package as its entry file", "packages/tools/src/purge.mjs", (s) => s.replace("content && bare ? folder() || file()", "content && bare ? file() || folder()"), "the purge reads a package named as content as its whole folder"],
  ["lint that reads an input's type with its case", "packages/tools/src/lint.browser.mjs", (s) => s.replaceAll("if (attrs.type) attrs.type = attrs.type.toLowerCase();", ""), "the page lint gives field 6 of fields.html no finding"],
  ["lint that passes a field with no side padding", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (bare(k) && none(", "if (false && bare(k) && none("), "the page lint gives field 12 of fields.html \"no padding at its start\""],
  ["lint that passes a field icon with no cell", "packages/tools/src/lint.browser.mjs", (s) => s.replace('&& !k.toks.includes(cell)) found', "&& false) found"), "the page lint gives field 14 of fields.html \"the icon at its start isn't a cell\""],
  ["lint that takes an inverse fill's text from another state", "packages/tools/src/lint.browser.mjs", (s) => s.replace("variant ? x.startsWith(`${variant}:`) && INVERSE_TEXT.test(x.slice(variant.length + 1)) : INVERSE_TEXT.test(x)", "INVERSE_TEXT.test(x)"), "the lint passes good.html"],
  ["lint that lets quiet text sit in a row that turns inverse", "packages/tools/src/lint.browser.mjs", (s) => s.replace("-(9|12)$", "-9$"), "the lint finds what bad.html marks, and nothing else"],
  ["lint fix hint naming a repository path", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(nowind-ui/manifests/nowind.recipes.manifest.json lists it)", "(packages/core/generated/nowind.recipes.manifest.json lists it)"), "the lint's words name no file npm doesn't ship"],
  ["lint that passes when it checks nothing", "packages/tools/src/lint.mjs", (s) => s.replace("if (!files.length) return nothing(", "if (false) return nothing("), "the lint exits 2 when it finds no file to check"],
  ["page lint that passes when it checks nothing", "packages/tools/src/lint.mjs", (s) => s.replace("if (!pages.length) return nothing(", "if (false) return nothing("), "the lint --page exits 2 when it finds no file to check"],
  ["lint that skips an empty path in silence", "packages/tools/src/lint.mjs", (s) => s.replace("if (empty.length && empty.length < paths.length)", "if (false)"), "the lint names an empty folder beside a full one, its --json still JSON"],
  ["purge that skips an empty path in silence", "packages/tools/src/purge.mjs", (s) => s.replace("if (empty.length) console.error(", "if (false) console.error("), "the purge names an empty folder beside a full one"],
  ["purge that calls no content a finding", "packages/tools/src/purge.mjs", (s) => s.replace("is always read)`); process.exit(2); }", "is always read)`); process.exit(1); }"), "the purge exits 2 and writes nothing when no content file is found"],
  ["lint that reads data-type as a type", "packages/tools/src/lint.browser.mjs", (s) => s.replace("const k = name.toLowerCase(), v", 'const k = name.toLowerCase().replace("data-", ""), v'), "the defaults layer gives h-8 to <input data-type=\"submit\">"],
  ["lint that misses an upper-case input in a label", "packages/tools/src/lint.browser.mjs", (s) => s.replace("matchAll(/<input\\b([^>]*)>/gi)", "matchAll(/<input\\b([^>]*)>/g)"), "the defaults layer doesn't give text-sm to <label><INPUT type=\"radio\"> Name</label>"],
  ["lint that crashes on a missing path", "packages/tools/src/lint.mjs", (s) => s.replace("const missing = paths.filter((p) => !existsSync(p));", "const missing = [];"), "the lint exits 2 with no stack trace on a path that doesn't exist"],
  ["lint that takes a manifest of any shape", "packages/tools/src/lint.mjs", (s) => s.replace("if (!shaped(HOLDS[n], d))", "if (false)"), "the lint names a classes.manifest.json of another shape"],
  ["find that takes a manifest of any shape", "packages/tools/src/cli.mjs", (s) => s.replace("throw new Error(\"it doesn't hold what the lookup reads\");", "rows = null;"), "nowind find names the manifest it can't read: {}"],
  ["lint that loses its place after a letter lower case makes two", "packages/tools/src/lint.browser.mjs", (s) => s.replace('html.slice(at).search(new RegExp(`</${tag}`, "i"))', "html.toLowerCase().indexOf(`</${tag}`, at) - at"), "the docs lint and the command read agree.html alike"],
  ["purge that crashes on a folder for a stylesheet", "packages/tools/src/purge.mjs", (s) => s.replace("if (statSync(cssFile).isDirectory())", "if (false)"), "the purge refuses a folder for a stylesheet"],
  ["lint tokenizers that read one page differently", "packages/tools/src/lint.browser.mjs", (s) => s.replace('const PARSE_VOID = new Set(["input", "img", "br", ', 'const PARSE_VOID = new Set(["input", "img", '), "the docs lint and the command read agree.html alike"],
  ["browser lint that needs Node", "packages/tools/src/lint.browser.mjs", (s) => s.replace("kind = kind ||", "kind = kind || process.env.KIND ||"), "the lint gives in a page what it gives in Node"],
  ["browser lint that imports a module", "packages/tools/src/lint.browser.mjs", (s) => 'import { readFileSync } from "node:fs";\n' + s, "the lint gives in a page what it gives in Node"],
  ["browser purge that imports a module", "packages/tools/src/purge.browser.mjs", (s) => 'import { readFileSync } from "node:fs";\n' + s, "the purge gives in a page what it gives in Node"],
  ["browser purge that needs Node", "packages/tools/src/purge.browser.mjs", (s) => s.replace("const candidates = new Set(), patterns", "Buffer.from(css); const candidates = new Set(), patterns"), "the purge gives in a page what it gives in Node"],
  ["nowind command that hides a tool's exit code", "packages/tools/src/cli.mjs", (s) => s.replace("return r.status ?? 1;", "return 0;"), "nowind lint is nowind-lint"],
  ["nowind command that passes a wrong command", "packages/tools/src/cli.mjs", (s) => s.replace("  return 2;\n}", "  return 0;\n}"), "nowind prints the usage and exits 2"],
  ["nowind command that hides its usage", "packages/tools/src/cli.mjs", (s) => s.replace("const USAGE = `usage: nowind <command>", "const USAGE = `nowind"), "nowind prints the usage and exits 2"],
  ["find with no name that passes", "packages/tools/src/cli.mjs", (s) => s.replace('[--json]"); return 2;', '[--json]"); return 0;'), "nowind find prints the usage and exits 2"],
  ["find with no data that passes", "packages/tools/src/cli.mjs", (s) => s.replace("console.error(e.message); return 2;", "console.error(e.message); return 0;"), "nowind find with no data to read says so"],
  ["find that forgets one bad name among good ones", "packages/tools/src/cli.mjs", (s) => s.replace("found.every(usable)", "found.some(usable)"), "nowind find exits 1 on an unknown name beside a known one"],
  ["find that takes -- as a name", "packages/tools/src/cli.mjs", (s) => s.replace(' && a !== "--" &&', " &&"), "nowind find reads -- as the end of its options"],
  ["nowind command that runs when imported", "packages/tools/src/cli.mjs", (s) => s.replace("if (process.argv[1] && real(", "if (true || real("), "nowind runs nothing when imported"],
  ["find that forgets a left-out variant on a real class", "packages/tools/src/find.mjs", (s) => s.replace("if (!known || has.ships === false)", "if (!known)"), "nowind find says what each name is"],
  ["find that calls a left-out class usable", "packages/tools/src/cli.mjs", (s) => s.replace("found.every(usable)", "found.every((f) => f.exact.length)"), "nowind find dark:bg-neutral-1 exits 1"],
  ["find that can't print a list of numbers", "packages/tools/src/cli.mjs", (s) => s.replace("String(x).startsWith", "x.startsWith"), "nowind find knows every stable name, whatever its record holds"],
  ["find that hands out its own list of variants", "packages/tools/src/find.mjs", (s) => s.replace("variants = [...(variantsOf(css).get(base) || [])]", "variants = variantsOf(css).get(base) || []"), "find hands out a list of variants of its own"],
  ["find that doesn't know a scope class", "packages/core/generated/classes.manifest.json", (s) => s.replace('"class": "prose"', '"class": "prose-x"'), "nowind find knows every stable name, whatever its record holds"],
  ["find that loses a variant", "packages/tools/src/find.mjs", (s) => s.replace("map.get(base).push(name.slice(0, at));", 'if (!name.startsWith("md:")) map.get(base).push(name.slice(0, at));'), "nowind find gives each class the variants the name lock gives it"],
  ["find that forgets a removed class", "packages/tools/src/find.mjs", (s) => s.replace("if (gone) exact.push", "if (false) exact.push"), "nowind find says what each name is"],
  ["find that passes a variant Nowind doesn't ship", "packages/tools/src/find.mjs", (s) => s.replace("ships: variants.includes(variant)", "ships: true"), "nowind find md:rounded-full exits 1"],
  ["find drops a recipe pack from older data", "packages/tools/src/find.mjs", s => s.replace('recipe.pack ?? "recipes"', 'recipe.pack'), "find runs in a page, after the purge's module"],
  ["find prints no class pack", "packages/tools/src/cli.mjs", s => s.replaceAll("pack      ", "          "), "nowind find prints the stylesheet packs in text and JSON"],
  ["find that needs Node", "packages/tools/src/find.mjs", (s) => s.replace("const name = query.trim()", "process.cwd(); const name = query.trim()"), "find runs in a page, after the purge's module"],
  ["lint that lets inverse text sit anywhere", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(k === 6 && inverse)", "k === 6"), "the lint finds what bad.html marks, and nothing else"],
  ["lint that refuses quiet inverse text", "packages/tools/src/lint.browser.mjs", (s) => s.replace(" || (k === 6 && inverse)", ""), "the lint passes good.html"],
  ["shipped lint that declares a name twice", "packages/nowind-ui/dist/js/nowind.lint.mjs", (s) => s + "\nconst PACKS = [];\n", "the shipped lint prints what the source prints"],
  ["shipped purge that drops the content", "packages/nowind-ui/dist/js/nowind.purge.mjs", (s) => s.replace("if (name && !used(name)) return false;", "if (name) return false;"), "the shipped purge prints what the source prints"],
  ["lint that takes a status band for a toast", "packages/tools/src/lint.browser.mjs", (s) => s.replace('if (toks.has("bg-neutral-12") && [...toks].some((x) => x.startsWith("shadow-"))) return "toast";', 'if (toks.has("bg-neutral-12")) return "toast";'), "out of the toast's geometry"],
  ["lint that drops a rule", "packages/tools/src/lint.browser.mjs", (s) => s.replace("if (solid && !variant && surface[0] !== pal", "if (false && solid && !variant && surface[0] !== pal"), "the lint finds what bad.html marks, and nothing else"],
  ["lint that doesn't name a removed class's replacement", "packages/tools/src/lint.browser.mjs", (s) => s.replace("const was = Object.hasOwn(retired, name) ? retired[name] : null;", "const was = null;"), "the lint says what to write for the removed class gap-gutter"],
  ["lint that misses a removed class under a variant", "packages/tools/src/lint.browser.mjs", (s) => s.replace("name = t.slice(variant.length);", "name = t;"), "the lint says what to write for the removed class md:px-control"],
  ["purge that keeps an unused class", "packages/tools/src/purge.browser.mjs", (s) => s.replace("if (name && !used(name)) return false;", "if (name && !used(name) && 0) return false;"), "the purge passes its self-test"],
  ["build plugin that forgets keep", "packages/tools/src/plugins.mjs", (s) => s.replace("return { content: options.content || DEFAULT_CONTENT, keep, tokens", "return { content: options.content || DEFAULT_CONTENT, keep: [], tokens"), "the build plugins pass their self-test"],
  ["build plugin that empties the theme part", "packages/tools/src/plugins.mjs", (s) => s.replace("declaresTheme(css) && holdsRules(css)", "declaresTheme(css)"), "the build plugins pass their self-test"],
  ["build plugin that misses Nowind's renamed layers", "packages/tools/src/plugins.mjs", (s) => s.replace("|nowind\\.(?:theme|reset)\\b)/", ")/"), "the build plugins pass their self-test"],
  ["token purge that drops a token another reads", "packages/tools/src/purge.browser.mjs", (s) => s.replace("for (const r of graph.get(n) || []) todo.push(r);", ""), "the purge passes its self-test"],
  ["lint that takes a pack class's variant for no class", "packages/tools/src/lint.mjs", (s) => s.replace(', roles: sheet("nowind.roles.min.css")', ""), "every class of a pack is that pack's, under each of its variants"],
  ["lint that takes a layer's name for a class", "packages/tools/src/lint.browser.mjs", (s) => s.replace('@layer[^{;]*|', ""), "the lint knows no core class the name lock doesn't have"],
  ["lint that loses a class", "packages/tools/src/lint.browser.mjs", (s) => s.replace("(?![0-9])(?:", "(?![0-9t])(?:"), "the lint knows every core class the name lock has"],
  ["lint that loses the classes after a bracket in a url", "packages/tools/src/lint.browser.mjs", (s) => s.replace(String.raw`url\((?:"(?:\\.|[^"\\])*"|[^)"]*)\)`, String.raw`url\([^)]*\)`), "the lint reads a sheet's classes past text that holds a dot, a quote or a bracket"],
  ["lint with a broken manifest it doesn't name", "packages/tools/src/lint.mjs", (s) => s.replace("throw new Error(`nowind-lint: can't read", "throw e; new Error(`nowind-lint: can't read"), "the lint names a classes.manifest.json that isn't JSON"],
  ["lint with no data that crashes", "packages/tools/src/lint.mjs", (s) => s.replace("console.error(e.message); return 2;", "throw e;"), "the lint with no data to read says so in one line"],
  ["lint that gives one finding where two are marked", "packages/tools/src/lint.mjs", (s) => s.replace("findings.push(...r.findings);", "findings.push(...r.findings.filter((x, i, all) => all.findIndex((y) => y.rule === x.rule && y.line === x.line) === i));"), "the lint finds what bad.html marks, and nothing else"],
  ["lint whose defaults reader throws", "packages/tools/src/lint.browser.mjs", (s) => s.replace("export function expandDefaults(", "export function expandDefaults() { throw new Error(\"broken\"); }\nfunction unused("), "the defaults layer gives h-8 to <input type=\"text\" placeholder=\"e.g. type=image\">"],
  ["lint that takes any variant of a pack class", "packages/tools/src/lint.browser.mjs", (s) => s.replace("PACKS.find((k) => packs[k].has(t))", 'PACKS.find((k) => packs[k].has(t.slice(t.lastIndexOf(":") + 1)))'), "a pack class under a made-up variant is no pack's"],
  ["lint that accepts fixed padding on small controls", "packages/tools/src/lint.browser.mjs", (s) => s.replace('const CAPS = S("px-cap"', 'const CAPS = S("px-2.5", "px-cap"'), "the geometry audit requires cap padding instead of px-2.5 on nested button"],
];

export const SUITE = { name: "tools", file: join(repo, "packages/tools/test/check.mjs"), check, BREAKS, CHECKERS };

if (isMain(import.meta.url)) await main(SUITE);
