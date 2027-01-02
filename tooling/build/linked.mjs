// The same inner box for a native control, a recipe and a rendered contract.
// Keep native styles in defaults and recipe styles in recipes so author utilities
// still win. Only a contract's own geometry hooks replace its classic utility stack.
// Include a control that is itself the scope root. Implicit @scope selectors match descendants only.
const scope = (rules) => `@scope ([data-spacing="linked"]) {\n${rules.map((r) => "  :where(:scope, :scope *)" + r).join("\n")}\n}`;
// The registered length converts a unitless zero to 0px before clamp mixes lengths.
const localSize = (name) => `--control-height: var(--${name}-height, calc(var(--control-height-steps) * var(--step))); --_linked-radius: var(--${name}-radius, calc(var(--control-radius-units) * var(--control-unit))); --control-radius: clamp(0px, var(--_linked-radius), var(--control-height) / 2)`;
// As with the native defaults, an explicit axis or square size wins
// over the linked minimum. Rendered controls own their classic stacks.
// Match a utility at any HTML class boundary, including formatted markup.
// Full six-digit escapes survive whitespace folding in CSS minifiers.
export const classPrefix = prefix => ["", " ", "\\000009", "\\00000a", "\\00000c", "\\00000d"]
  .map(space => `[class${space ? "*" : "^"}="${space}${prefix}-"]`).join(", ");
const unsized = axis => `:where(:not(${classPrefix(axis)}, ${classPrefix("size")}))`;
const edge = ':is(.icon, svg, [data-nw-control="nested"])';

// Preserve the reset's six-line minimum only when the author omitted rows.
const multilineMinimum = box => [
  `${box}${unsized("h")} { min-block-size: var(--control-height); }`,
  `${box}:where(:not([rows])) { min-block-size: max(6lh, var(--control-height)); }`,
];

// Compute both edges once in defaults. Each layer supplies its own fallback
// for a text edge. Reset the private properties on every nested control.
function ends(hidden) {
  const visible = `:not([hidden], ${hidden})`;
  const box = ":where(button, a, [data-nw-control], :has(> input, > .icon, > svg))";
  const named = ":where(button:is([aria-label], [aria-labelledby]))";
  return [
    `${box} { --_edge-start: initial; --_edge-end: initial; --_square-min: initial; --_square-inset: initial; --_square-flex: initial; }`,
    `:where(:has(> ${edge}:not([hidden]):nth-child(1 of ${visible}))) { --_edge-start: var(--control-icon-padding); }`,
    `:where(:has(> ${edge}:not([hidden]):nth-last-child(1 of ${visible}))) { --_edge-end: var(--control-icon-padding); }`,
    `${named}:where(:has(> :is(i, .icon, svg)${visible}):not(:has(> :nth-child(2 of ${visible})))) { --_square-inset: 0px; --_square-min: var(--control-height); --_square-flex: none; }`,
  ];
}

// Evaluate both ends and the visible count from the same ordered display
// rules. Container variants follow viewport variants in the utility layers.
// A later display class restores an item hidden at an earlier breakpoint.
function responsiveEnds([media, container]) {
  const conditions = ({ kind, sizes, displays, selector }, base) => {
    let hidden = base;
    return sizes.map(([name, width]) => {
      const variant = cls => selector((kind === "container" ? "@" : "") + name + ":" + cls);
      const hide = variant("hidden"), show = displays.map(variant).join(", ");
      hidden = `:is(${hide}, ${hidden}:not(${show}))`;
      return { query: `@${kind} (min-width: ${width}px)`, hidden, variants: [hide, show] };
    });
  };
  const wrap = (query, body) => `${query} {\n${body}\n}`;
  // Only a child with a display-hiding class can change the geometry.
  // Keep the responsive selectors out of purged sheets that need none.
  const hides = [media, container].flatMap(q => conditions(q, ".hidden").map(c => c.variants[0]));
  const mask = `:where(:has(> :is(.hidden, ${hides.join(", ")})))`;
  const self = `:where(${container.selector("@container")})`;
  const responsive = hidden => scope(ends(hidden).map(rule => mask + rule).concat([
    // A container can query its own width only on its children. Apply the
    // same visibility filter there, including siblings hidden by either query.
    `${mask}${self} > :where(${edge}) { --_self-start: initial; --_self-end: initial; }`,
    ...["start", "end"].map((side, i) =>
      `${mask}${self} > :where(${edge}:nth-${i ? "last-" : ""}child(1 of :not([hidden], ${hidden}))) { --_self-${side}: var(--_delta-${side}, 0px); }`),
  ]));
  const within = hidden => conditions(container, hidden).map(c => wrap(c.query, responsive(c.hidden))).join("\n");
  const rules = [responsive(".hidden"), within(".hidden")];
  for (const m of conditions(media, ".hidden")) {
    rules.push(wrap(m.query, responsive(m.hidden) + "\n" + within(m.hidden)));
  }

  // On the query container keep the text inset. A visible glyph at an
  // exposed end moves by the difference unless a utility sets that edge.
  const variants = conditions(container, ".hidden").flatMap(c => c.variants);
  // Transfer the inset only when the matching child rules apply.
  // A change from flex to block alone preserves both icon edges.
  const own = `${mask}${self}:where(:is(button, a, [data-nw-control]):has(> :is(${variants.join(", ")})))`;
  const padding = prefix => [prefix + "p", prefix + "px"].map(classPrefix).join(", ");
  rules.push(scope([
    `${own} { --_edge-start: initial; --_edge-end: initial; --_delta-start: initial; --_delta-end: initial; }`,
    ...["start", "end"].map((side, i) =>
      `${own}:where(:not(${padding("")}, ${classPrefix(i ? "pe" : "ps")})) { --_delta-${side}: calc(var(--control-icon-padding) - var(--button-padding, var(--control-side-padding))); }`),
  ]));
  for (const [name, width] of media.sizes) {
    rules.push(wrap(`@media (min-width: ${width}px)`, scope([
      `${self}:where(${padding(name + ":")}) { --_delta-start: initial; --_delta-end: initial; }`,
    ])));
  }
  return rules.join("\n");
}

const insets = fallback => `padding-inline: var(--_square-inset, var(--_edge-start, ${fallback})) var(--_square-inset, var(--_edge-end, ${fallback}))`;

function square(box) {
  return `${box} { inline-size: var(--control-height); block-size: var(--control-height); padding: 0; flex: none; }`;
}

export function linkedDefaults(buttons, fields, queries) {
  const button = `:where(${buttons})`;
  const label = "label[for]:not([class], [hidden])";
  const pair = `${label} ~ :is(${fields}, select, textarea):not([hidden], .hidden)`;
  const mixed = `:where(form:not([class]):has(> ${pair}))`;
  const item = ":not([hidden], .hidden, input[type=hidden], script, style, template)";
  return scope([
    // The reset sets its own reading line on body, even under a linked html.
    ':where([data-spacing="linked"], body, .scope, .tier-product, .tier-content, .tier-brand) { line-height: var(--body-line); }',
    `${button} { ${localSize("button")}; ${insets("var(--button-padding, var(--control-side-padding))")}; gap: var(--button-gap, var(--control-part-gap)); border-radius: var(--button-radius, var(--control-radius)); corner-shape: var(--corner-shape); line-height: var(--label-line); white-space: normal; overflow-wrap: anywhere; }`,
    ':where(button, a, [data-nw-control], [data-nw-joined], [data-nw-layout], [data-nw-field], [role="toolbar"], [class*="gap-"]) { --_responsive-x: initial; --_responsive-y: initial; }',
    ...ends(".hidden"),
    `${button}:where([aria-label], [aria-labelledby]) { inline-size: auto; flex: var(--_square-flex, revert-layer); }`,
    `${button}:where([aria-label], [aria-labelledby])${unsized("w")} { min-inline-size: var(--_square-min, revert-layer); }`,
    `${button} > :where(svg) { width: var(--icon-medium); height: var(--icon-medium); flex: none; }`,
    ':where([role="toolbar"]) { display: flex; flex-wrap: wrap; }',
    `:where(${fields}, select:not([multiple], [size])) { padding-inline: var(--field-padding, var(--control-side-padding)); }`,
    `:where(${fields}, select:not([multiple], [size])) { ${localSize("field")}; border-radius: var(--field-radius, var(--control-radius)); corner-shape: var(--corner-shape); line-height: var(--label-line); }`,
    `:where(textarea) { ${localSize("field")}; font-size: var(--F); line-height: var(--body-line); padding-inline: var(--field-padding, var(--control-side-padding)); border-radius: var(--field-radius, var(--control-radius)); corner-shape: var(--corner-shape); }`,
    ...multilineMinimum(":where(textarea)"),
    `:where(div:not([class], [role]):has(> :is(button, input[type="button"], input[type="submit"])), [role="toolbar"]) { align-items: center; gap: var(--button-row-gap, var(--control-gap)); }`,
    `:where(form:not([class])) { gap: var(--form-gap, var(--field-group-gap)); }`,
    `:where(label:not([class]):not(:has(input))) { margin-block-end: var(--label-gap, var(--field-label-gap)); }`,
    // A direct label and its control occupy separate grid rows. Space the
    // groups with margins so an author's row gap never needs to be subtracted.
    `${mixed} { row-gap: 0; }`,
    // Finish each group on the field or wrapper. Hidden siblings take no grid row.
    `${mixed} > :where(${item}:not(${label}):has(~ ${item})) { margin-block-end: var(--form-gap, var(--field-group-gap)); }`,
  ]) + "\n" + responsiveEnds(queries);
}

// A classic height-sized cell spaces itself. In linked controls its content
// becomes the actual icon box. Adjacent boxes are separated by flex gap alone.
function iconRules(parent, glyph = ":where(.icon, svg)") {
  const child = `${parent} > ${glyph}`;
  return [
    `${child}:is([hidden], .hidden) { display: none; }`,
    `${child} { width: var(--icon-medium); height: var(--icon-medium); margin: 0; margin-inline: var(--_self-start, 0px) var(--_self-end, 0px); padding: 0; flex: none; }`,
    ...["small", "large"].map((size) => `${child}[data-nw-glyph="${size}"] { width: var(--icon-${size}); height: var(--icon-${size}); }`),
  ];
}

export function linkedIcons(pack) {
  // The option text end follows the linked role even when the classic
  // picker measures its end from the curvature of the field.
  const option = name => `:is(select).${name} option { padding-inline-end: var(--control-padding); }`;
  if (pack === "recipes") return scope([...iconRules(":where(.btn, .icon-btn, .field)"), option("select")]);
  // Author-supplied utilities outrank defaults. Only a rendered control’s
  // own icon cell needs to replace its baked-in classic size and insets.
  return scope([
    option("select-base"),
    ...iconRules(":where(button, [data-nw-control])"),
    ...iconRules("[data-nw-control]", ".icon"),
  ]);
}

export function linkedControls(pack) {
  const recipes = pack === "recipes";
  const box = recipes ? ":is(.btn, .icon-btn, .field, .select)" : "[data-nw-control]";
  const button = recipes ? ":is(.btn, .icon-btn)" : `${box}:where(button)`;
  const multiline = recipes ? ".textarea" : "[data-nw-field] > :where(textarea)";
  const field = recipes ? ".field" : '[data-nw-control="field"]';
  const select = recipes ? ".select" : ':is(select)[data-nw-control]';
  // Match the specificity of the classic two-class size rules. The option
  // and its picker inherit the same measurements from the select.
  const picker = recipes ? ":is(.select, .select.select-sm, .select.select-lg)" : `${select}.select-base`;
  const size = (s) => recipes ? `:is(.btn-${s}, .icon-btn-${s}, .field-${s}, .select-${s})` : `[data-nw-size="${s}"]`;
  return scope([
    `${size("sm")} { --control-height-steps: 7; }`,
    `${size("lg")} { --control-height-steps: 9; }`,
    `${box}${recipes ? unsized("h") : ""} { min-block-size: var(--control-height); }`,
    `${box} { block-size: auto; min-inline-size: 0; font-size: var(--F); line-height: var(--label-line); ${insets("var(--control-side-padding)")}; gap: var(--control-part-gap); border-radius: var(--control-radius); corner-shape: var(--corner-shape); }`,
    `${button} { ${localSize("button")}; ${insets("var(--button-padding, var(--control-side-padding))")}; gap: var(--button-gap, var(--control-part-gap)); }`,
    `${button}${unsized("w")} { min-inline-size: var(--_square-min, 0px); }`,
    `${multiline} { ${localSize("field")}; font-size: var(--F); line-height: var(--body-line); padding-inline: var(--field-padding, var(--control-side-padding)); border-radius: var(--control-radius); corner-shape: var(--corner-shape); }`,
    ...multilineMinimum(multiline),
    `${field} { ${insets("var(--field-padding, var(--control-side-padding))")}; ${localSize("field")}; }`,
    square(recipes ? ".icon-btn" : ':is([data-nw-control="icon"], [data-nw-control="nested"])'),
    `${field} > input { margin: 0; text-indent: 0; block-size: auto; flex: 1 1 0%; min-inline-size: 0; }`,
    `${select} { padding-inline-end: var(--control-icon-padding); }`,
    `${picker} { --_option-h: var(--control-height); --_option-r: var(--control-radius); --_option-font: var(--F); --_option-line: var(--label-line); }`,
    ...(recipes ? [7, 8, 9].map(n =>
      `.select:is(.h-${n}, .size-${n}) { --_option-h: calc(${n} * var(--spacing)); }`) : []),
    `${select}::picker-icon { align-self: center; inline-size: var(--icon-small); block-size: var(--icon-small); mask-size: contain; }`,
    ...(recipes ? [] : [
      // h-7 and h-9 already have literal picker sizes. Keep h-8 literal
      // too when it is the author's stack, outside the component contract.
      '.select-base.h-8:where(:not([data-nw-control])) { --_option-h: calc(8 * var(--spacing)); }',
      '[data-nw-layout="row"][data-nw-gap="auto"]:has(> :is([data-nw-control], [data-nw-field], [data-nw-joined]), > [data-a2ui-node] > :is([data-nw-control], [data-nw-field], [data-nw-joined])) { gap: var(--control-gap); }',
      '[data-nw-layout="column"][data-nw-gap="auto"]:has(> [data-nw-field], > [data-a2ui-node] > [data-nw-field]) { gap: var(--field-group-gap); }',
      // Keep the editor usable on narrow screens. Long affixes can break and
      // move onto their own line instead of consuming the input's last pixels.
      '[data-nw-control="field"]:has(> [data-nw-affix]) { flex-wrap: wrap; }',
      '[data-nw-control="field"] > [data-nw-affix] { min-inline-size: 0; max-inline-size: 100%; overflow-wrap: anywhere; }',
      '[data-nw-control="field"]:has(> [data-nw-affix]) > input { flex-basis: 6ch; min-inline-size: min(6ch, 100%); }',
      '[data-nw-field] { gap: var(--field-label-gap); min-inline-size: 0; }',
      ':is([data-nw-control="nested"], [data-nw-actions] button:not([popover] *)) { --control-height-steps: 6; --control-height: var(--nested-height); }',
      '[data-nw-actions] > :has(> button[aria-haspopup="menu"]) { display: flex; }',
      square('[data-nw-actions] button[aria-haspopup="menu"]:has(> .icon:only-child)'),
      '[data-nw-control="icon"][data-nw-shape="round"] { border-radius: 50%; corner-shape: round; }',
      '[data-nw-joined] { gap: 0; }',
      '[data-nw-joined] > button:not(:first-of-type) { border-start-start-radius: 0; border-end-start-radius: 0; }',
      '[data-nw-joined] > button:not(:last-of-type) { border-start-end-radius: 0; border-end-end-radius: 0; }',
      `[data-nw-control="tags"] { ${localSize("field")}; flex-wrap: wrap; }`,
      '[data-nw-control="tags"] > span { max-inline-size: 100%; block-size: auto; min-block-size: var(--nested-height); overflow-wrap: anywhere; }',
      '[data-nw-control="tags"] > input { margin: 0; text-indent: 0; flex: 1 1 8ch; }',
    ]),
  ]);
}
