// Find: what a Nowind name is, from the shipped manifests. A recipe gives its class stack, a class what it declares and
// the variants it takes, a token its value and whether you may set it, a class Nowind removed or leaves out what to write
// instead. Any other text gives the names that hold it. No dependencies but the purge's browser module, and nothing of
// Node's, so it runs in a page, a worker or an editor on data you hold:
//
//   import { find } from "nowind-ui/find";
//   const { exact, matches } = find("btn", { classes, manifest, recipes, tokens, css });
//
// The data: classes.manifest.json, nowind.manifest.json, nowind.recipes.manifest.json and tokens.registry.json of
// nowind-ui/manifests, parsed, and the text of nowind.all.min.css, which says which variants each class takes.
import { stylesheetClasses } from "./purge.browser.mjs";

// The variants each class takes, read once per stylesheet.
let read = null;
function variantsOf(css) {
  if (read?.css === css) return read.map;
  const map = new Map();
  for (const name of stylesheetClasses(css)) {
    const at = name.lastIndexOf(":") + 1;
    if (!at) continue;
    const base = name.slice(at);
    if (!map.has(base)) map.set(base, []);
    map.get(base).push(name.slice(0, at));
  }
  for (const list of map.values()) list.sort();
  read = { css, map };
  return map;
}

export function find(query, { classes, manifest, recipes, tokens, css }) {
  const name = query.trim().replace(/^\./, ""), exact = [];
  if (!name) return { query, exact, matches: { recipes: [], classes: [], tokens: [] } };
  const token = tokens.tokens.find((t) => t.token === name);
  if (token) exact.push({ ...token, is: "token", name });
  // A class may come with its variant (hover:bg-accent-1-9): the base class is what it is, and the variant is there or not.
  const at = name.lastIndexOf(":") + 1, variant = name.slice(0, at), base = name.slice(at), variants = [...(variantsOf(css).get(base) || [])];
  const recipe = recipes.classes.find((r) => r.class === base), cls = classes.classes.find((c) => c.class === base);
  const has = variant ? { variant, ships: variants.includes(variant) } : {};
  if (recipe) exact.push({ ...recipe, pack: recipe.pack ?? "recipes", is: "recipe", name: base, variants, ...has });
  if (cls) exact.push({ ...cls, is: "class", name: base, variants, ...has });
  const known = exact.length > 0;
  // What to write instead: of a class that is gone, or of one Nowind leaves out, by the whole name too, since a variant can
  // be what is left out (dark:bg-neutral-1, whose class is real).
  if (!known || has.ships === false) {
    const gone = !known && Object.hasOwn(manifest.retired.classes, base) ? manifest.retired.classes[base] : null;
    const left = gone ? null : manifest.tailwind.omitted.find((o) => new RegExp(o.match).test(name) || !known && new RegExp(o.match).test(base));
    if (gone) exact.push({ is: "removed", name: base, removedIn: gone.removedIn, use: gone.use });
    if (left) exact.push({ is: "omitted", name, use: left.use, why: left.why });
  }
  // Names that hold the text: those that start with it first, then the manifests' order. An exact name lists its own
  // family (btn: btn-primary, btn-sm), not every name it happens to sit in (p-4: gap-4).
  // Part of a name after a variant (hover:rounded) is looked for without it.
  const text = base.toLowerCase(), family = known;
  const pick = (names) => {
    const starts = (n) => n.toLowerCase().replace(/^--/, "").startsWith(text.replace(/^--/, ""));
    const hits = names.filter((n) => family ? n.startsWith(`${base}-`) : text && n.toLowerCase().includes(text));
    return [...hits.filter(starts), ...hits.filter((n) => !starts(n))];
  };
  return { query, exact, matches: { recipes: pick(recipes.classes.map((r) => r.class)), classes: pick(classes.classes.map((c) => c.class)), tokens: pick(tokens.tokens.map((t) => t.token)) } };
}
