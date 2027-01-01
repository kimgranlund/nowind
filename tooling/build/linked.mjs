// The same inner box for a native control, a recipe and a rendered contract.
// Keep native styles in defaults and recipe styles in recipes so author utilities
// still win. Only a contract's own geometry hooks replace its classic utility stack.
// Include a control that is itself the scope root. Implicit @scope selectors match descendants only.
const scope = (rules) => `@scope ([data-spacing="linked"]) {\n${rules.map((r) => "  :where(:scope, :scope *)" + r).join("\n")}\n}`;
// Thirds needs the local painted corner, capped at half the height.
const localSize = (name) => `--control-height: var(--${name}-height, calc(var(--control-height-steps) * var(--step))); --control-radius: clamp(0px, var(--${name}-radius, calc(var(--control-radius-units) * var(--control-unit))), var(--control-height) / 2)`;
const visible = ":not([hidden], .hidden)";
const edge = ':is(.icon, svg, [data-nw-control="nested"])';

function ends(box) {
  return [
    `${box}:where(:has(> ${edge}:nth-child(1 of ${visible}))) { padding-inline-start: var(--control-icon-padding); }`,
    `${box}:where(:has(> ${edge}:nth-last-child(1 of ${visible}))) { padding-inline-end: var(--control-icon-padding); }`,
  ];
}
function square(box) {
  return `${box} { inline-size: var(--control-height); block-size: var(--control-height); padding: 0; flex: none; }`;
}

export function linkedDefaults(buttons, fields) {
  const button = `:where(${buttons})`;
  return scope([
    ':where([data-spacing="linked"]) { line-height: var(--body-line); }',
    `${button} { ${localSize("button")}; gap: var(--button-gap, var(--control-part-gap)); border-radius: var(--button-radius, var(--control-radius)); corner-shape: var(--corner-shape); line-height: var(--label-line); white-space: normal; overflow-wrap: anywhere; }`,
    ...ends(button),
    `${button} > :where(svg) { width: var(--icon-medium); height: var(--icon-medium); flex: none; }`,
    ':where([role="toolbar"]) { display: flex; flex-wrap: wrap; }',
    // Text beside an icon also satisfies :only-child. Let the button grow with
    // its contents. A lone medium glyph plus its clearance is square.
    `${button}:where([aria-label], [aria-labelledby]):where(:has(> :is(i, .icon, svg):only-child${visible})) { inline-size: auto; min-inline-size: var(--control-height); padding-inline: max(0px, var(--medium-icon-clearance)); flex: none; }`,
    `:where(${fields}, select:not([multiple], [size])) { ${localSize("field")}; border-radius: var(--field-radius, var(--control-radius)); corner-shape: var(--corner-shape); line-height: var(--label-line); }`,
    `:where(div:not([class], [role]):has(> :is(button, input[type="button"], input[type="submit"])), [role="toolbar"]) { align-items: center; gap: var(--button-row-gap, var(--control-gap)); }`,
    `:where(form:not([class])) { gap: var(--form-gap, var(--field-group-gap)); }`,
    `:where(label:not([class]):not(:has(input))) { margin-block-end: var(--label-gap, var(--field-label-gap)); }`,
  ]);
}

// A classic height-sized cell spaces itself. In linked controls its content
// becomes the actual icon box. Adjacent boxes are separated by flex gap alone.
export function linkedIcons() {
  const child = ':is(button, [data-nw-control], :has(> input)) > :is(.icon, svg)';
  return scope([
    `${child}[hidden] { display: none; }`,
    `${child} { width: var(--icon-medium); height: var(--icon-medium); margin: 0; padding: 0; flex: none; }`,
    ...["small", "large"].map((size) => `${child}[data-nw-glyph="${size}"] { width: var(--icon-${size}); height: var(--icon-${size}); }`),
  ]);
}

export function linkedControls(pack) {
  const recipes = pack === "recipes";
  const box = recipes ? ":is(.btn, .icon-btn, .field, .select)" : "[data-nw-control]";
  const field = recipes ? ".field" : '[data-nw-control="field"]';
  const select = recipes ? ".select" : ':is(select)[data-nw-control]';
  const size = (s) => recipes ? `:is(.btn-${s}, .icon-btn-${s}, .field-${s}, .select-${s})` : `[data-nw-size="${s}"]`;
  return scope([
    `${size("sm")} { --control-height-steps: 7; }`,
    `${size("lg")} { --control-height-steps: 9; }`,
    `${box} { min-block-size: var(--control-height); block-size: auto; min-inline-size: 0; font-size: var(--F); line-height: var(--label-line); padding-inline: var(--control-side-padding); gap: var(--control-part-gap); border-radius: var(--control-radius); corner-shape: var(--corner-shape); }`,
    `${box}:where(button) { padding-inline: var(--button-padding, var(--control-side-padding)); gap: var(--button-gap, var(--control-part-gap)); }`,
    `${field} { padding-inline: var(--field-padding, var(--control-side-padding)); ${localSize("field")}; }`,
    ...ends(box),
    square(recipes ? ".icon-btn" : ':is([data-nw-control="icon"], [data-nw-control="nested"])'),
    `${field} > input { margin: 0; text-indent: 0; block-size: auto; flex: 1 1 0%; min-inline-size: 0; }`,
    `${select} { padding-inline-end: var(--control-icon-padding); }`,
    `${select}::picker-icon { align-self: center; inline-size: var(--icon-small); block-size: var(--icon-small); mask-size: contain; }`,
    ...(recipes ? [] : [
      '[data-nw-layout="row"]:has(> :is([data-nw-control], [data-nw-field], [data-nw-joined]), > [data-a2ui-node] > :is([data-nw-control], [data-nw-field], [data-nw-joined])) { gap: var(--control-gap); }',
      '[data-nw-layout="column"]:has(> [data-nw-field], > [data-a2ui-node] > [data-nw-field]) { gap: var(--field-group-gap); }',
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
      '[data-nw-control="tags"] > input { flex: 1 1 8ch; }',
    ]),
  ]);
}
