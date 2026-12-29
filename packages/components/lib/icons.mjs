// Inline icons, for pages where Phosphor's icon font can't load (a strict CSP, a sandbox that blocks a font host or
// fetch). Nowind draws an icon as <i class="icon ph ph-{name}"></i> (ph-bold or ph-fill for another weight);
// inlineIcons swaps each one it has for the same <i>, its font classes dropped, holding the glyph as an inline SVG one em
// square in currentColor, so the icon, size and padding classes still apply. lookup is an object keyed by name, with
// -bold or -fill for those weights (what @nowind-ui/components/dist/icons/index.js exports as icons), or a function
// (name, weight) returning SVG markup. An icon it lacks keeps its font classes, so a page that also links the font still
// shows it. names(html) lists the icons a page uses, as lookup keys.
const WEIGHTS = ["bold", "fill", "light", "thin", "duotone"];
const ICON = /<i\b([^>]*?)\sclass="([^"]*)"([^>]*)><\/i>/g;

function parse(cls) {
  const list = cls.split(/\s+/).filter(Boolean);
  const weight = WEIGHTS.find((w) => list.includes(`ph-${w}`)) || (list.includes("ph") ? "regular" : null);
  const glyph = list.find((c) => /^ph-[a-z0-9]+(-[a-z0-9]+)*$/.test(c) && !WEIGHTS.includes(c.slice(3)));
  return weight && glyph ? { list, weight, name: glyph.slice(3) } : null;
}

export const iconKey = (name, weight = "regular") => (weight === "regular" ? name : `${name}-${weight}`);

export function names(html) {
  return [...new Set([...String(html).matchAll(ICON)].map((m) => parse(m[2])).filter(Boolean).map((p) => iconKey(p.name, p.weight)))].sort();
}

export function inlineIcons(html, lookup) {
  const get = typeof lookup === "function" ? lookup : (n, w) => (lookup && Object.hasOwn(lookup, iconKey(n, w)) ? lookup[iconKey(n, w)] : undefined);  // a name every object has (constructor) is no icon
  return String(html).replace(ICON, (tag, pre, cls, post) => {
    const p = parse(cls);
    const svg = p && get(p.name, p.weight);
    if (!svg) return tag;
    const rest = p.list.filter((c) => c !== "ph" && c !== `ph-${p.weight}` && c !== `ph-${p.name}`).join(" ");
    return `<i${pre} class="${rest}"${post}>${String(svg).replace(/^<svg\b/, '<svg width="1em" height="1em" aria-hidden="true" focusable="false"')}</i>`;
  });
}
