import { esc } from "../../../packages/components/lib/render.mjs";

export function fieldGeometry(spec) {
  const status = "Open the live example with JavaScript to measure its width, height and padding in CSS pixels.";
  const html = `<p class="text-base max-w-text">${esc(spec.geometry)}</p>
    <noscript><p class="text-sm fg-neutral-11 max-w-text">${status}</p></noscript>
    <div hidden data-field-geometry class="tier-product flex flex-col gap-4 min-w-0">
      <p class="text-sm fg-neutral-11"><a href="#example" class="fg-accent-1-11 hover:fg-neutral-12">Change the example</a> to update the measurements in CSS pixels.</p>
      <div id="schematic" role="img" class="rounded-md border border-neutral-3 bg-neutral-1 overflow-hidden"></div>
      <p data-key class="text-sm fg-neutral-11 max-w-text"></p>
      <table class="w-full text-sm">
        <thead><tr><th scope="col" class="ps-0 pe-2 py-2 font-medium text-start fg-neutral-11">Measurement</th>
          <th scope="col" class="py-2 font-medium text-end fg-neutral-11">Pixels</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>`;
  return { html, markdown: spec.geometry + "\n\n" + status };
}

// Serialized into the page. Measure the selected example in place, without duplicating controls.
export function measureField(live, selector) {
  const panel = document.querySelector("[data-field-geometry]");
  if (!panel) return;
  panel.stopMeasuring?.();
  const box = panel.querySelector("#schematic");
  const target = live.querySelector(selector);
  panel.dataset.measure = selector;
  panel.hidden = !target;
  if (!target) return;

  const bounds = el => el.getBoundingClientRect();
  const visible = el => bounds(el).width && bounds(el).height && !el.matches(".sr-only");
  const n = value => Number(value.toFixed(2));
  function draw() {
    const width = box.clientWidth;
    const rect = bounds(target);
    if (!width || !rect.width || !rect.height) return;
    const style = getComputedStyle(target);
    const rtl = style.direction === "rtl";
    const start = parseFloat(style.paddingInlineStart);
    const end = parseFloat(style.paddingInlineEnd);
    const rows = [["Width", rect.width], ["Height", rect.height], ["Start padding", start], ["End padding", end]];
    const top = parseFloat(style.paddingTop);
    const bottom = parseFloat(style.paddingBottom);
    if (top || bottom) rows.push(["Top padding", top], ["Bottom padding", bottom]);
    // Extra tags can scroll out of the box. Offscreen content has no stable edge inset.
    const scrolls = style.overflowX === "auto" && target.scrollWidth > target.clientWidth;
    const parts = scrolls ? [] : [...target.children].filter(visible);
    const column = style.flexDirection.startsWith("column");
    const gap = column ? style.rowGap : style.columnGap;
    if (parts.length > 1 && gap.endsWith("px")) rows.push([column ? "CSS row gap" : "CSS column gap", parseFloat(gap)]);

    const parent = getComputedStyle(target.parentElement);
    const stacked = parent.flexDirection.startsWith("column");
    const spacing = stacked ? parent.rowGap : parent.columnGap;
    if (target.parentElement !== live && spacing.endsWith("px") && parseFloat(spacing)) {
      rows.push([stacked ? "Parent row gap" : "Parent column gap", parseFloat(spacing)]);
    }

    // An icon can cancel a flex gap with a negative margin. Use the actual input edges for insets.
    const input = parts.find(el => el.matches("input.grow"));
    const inner = input && bounds(input);
    const indent = input && parseFloat(getComputedStyle(input).textIndent);
    if (inner) {
      const before = inner.left - rect.left, after = rect.right - inner.right;
      rows.push(["Input start inset", rtl ? after : before], ["Input end inset", rtl ? before : after]);
      if (indent) rows.push(["Text indent", indent]);
    }
    const icons = scrolls ? [] : [...target.querySelectorAll(".icon")].filter(visible);
    const glyphs = icons.map((el, index) => {
      const cell = bounds(el), css = getComputedStyle(el);
      const x = parseFloat(css.paddingLeft), y = parseFloat(css.paddingTop);
      const w = cell.width - x - parseFloat(css.paddingRight);
      const h = cell.height - y - parseFloat(css.paddingBottom);
      let label = icons.length === 1 ? "Icon" : "Icon " + (index + 1);
      if (inner && el.parentElement === target) {
        label = (cell.left < inner.left) !== rtl ? "Start icon" : "End icon";
      }
      rows.push([label + " cell width", cell.width], [label + " glyph box width", w]);
      return { left: cell.left + x, top: cell.top + y, width: w, height: h };
    });

    // Scale just the drawing. Keep dimension lines and labels in screen coordinates.
    const scale = Math.min(Math.max(1, width - 72) / rect.width, 164 / rect.height);
    const w = rect.width * scale, h = rect.height * scale;
    const x = (width - w - 36) / 2, y = 54;
    const right = x + w, base = y + h;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "block w-full font-mono fg-accent-2-11");
    svg.setAttribute("direction", "ltr");
    svg.setAttribute("height", Math.ceil(base + (inner ? 56 : 28)));
    svg.setAttribute("aria-hidden", "true");
    function mark(tag, attrs, text) {
      const el = document.createElementNS(svg.namespaceURI, tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      if (text) el.textContent = text;
      svg.append(el);
    }
    const word = (x, y, text, attrs = {}) => mark("text", {
      x, y, "text-anchor": "middle", "font-size": 12, fill: "currentColor", class: "fg-neutral-11", ...attrs,
    }, text);
    const line = d => mark("path", { d, stroke: "currentColor", fill: "none" });
    const band = (left, top, width, height) => mark("rect", {
      x: left, y: top, width, height, fill: "currentColor", class: "fg-accent-2-5",
    });
    const leftPad = (rtl ? end : start) * scale, rightPad = (rtl ? start : end) * scale;
    const px = x + parseFloat(style.borderLeftWidth) * scale;
    const py = y + parseFloat(style.borderTopWidth) * scale;
    const pw = right - px - parseFloat(style.borderRightWidth) * scale;
    const ph = base - py - parseFloat(style.borderBottomWidth) * scale;
    band(px, py, leftPad, ph);
    band(px + pw - rightPad, py, rightPad, ph);
    band(px + leftPad, py, pw - leftPad - rightPad, top * scale);
    band(px + leftPad, py + ph - bottom * scale, pw - leftPad - rightPad, bottom * scale);
    mark("rect", { x, y, width: w, height: h, fill: "none", stroke: "currentColor" });
    for (const part of parts) {
      const r = bounds(part);
      mark("rect", { x: x + (r.left - rect.left) * scale, y: y + (r.top - rect.top) * scale,
        width: r.width * scale, height: r.height * scale, fill: "none", stroke: "currentColor", "stroke-dasharray": "3 3" });
    }
    for (const r of glyphs) {
      band(x + (r.left - rect.left) * scale, y + (r.top - rect.top) * scale, r.width * scale, r.height * scale);
    }
    line(`M${x} 34h${w}M${x} 30v8M${right} 30v8`);
    word(x + w / 2, 23, "width " + n(rect.width));
    line(`M${right + 14} ${y}v${h}M${right + 10} ${y}h8M${right + 10} ${base}h8`);
    word(0, 0, (h > 65 ? "height " : "") + n(rect.height), { transform: `translate(${right + 33} ${y + h / 2}) rotate(-90)` });
    if (inner) {
      const a = inner.left - rect.left, b = rect.right - inner.right;
      const left = x + a * scale, last = right - b * scale;
      line(`M${x} ${base + 10}v8m0 -4H${left}m0 -4v8M${last} ${base + 10}v8m0 -4H${right}m0 -4v8`);
      const head = (rtl ? "end " : "start ") + n(a);
      const tail = (rtl ? "start " : "end ") + n(b);
      const room = (head.length + tail.length + 1) * 8 < w;
      word(x, base + 36, room ? head : String(n(a)), { "text-anchor": "start" });
      word(right, base + 36, room ? tail : String(n(b)), { "text-anchor": "end" });
      if (last - left > 52 && h > 18) word((left + last) / 2, y + h / 2 + 4, "input");
    } else if (!parts.length) {
      const name = target.getAttribute("role") || (target.matches("input") ? target.type : target.localName);
      if (name.length * 8 < w - leftPad - rightPad && h > 18) word(x + (w + leftPad - rightPad) / 2, y + h / 2 + 4, name);
    }

    const key = [];
    if (start || end || top || bottom || glyphs.length) key.push("Shading shows " +
      [start || end || top || bottom ? "padding" : "", glyphs.length ? "icon glyph boxes" : ""].filter(Boolean).join(" and ") + ".");
    if (scrolls) key.push("The contents scroll, so the diagram shows only the outer box and its padding.");
    if (parts.length) key.push("Dashed lines outline the parts inside.");
    if (inner) key.push("Insets run from the outer edges to the input.");
    if (indent) key.push("The text is indented " + n(indent) + " px inside the input.");
    const note = panel.querySelector("[data-key]");
    note.hidden = !key.length;
    note.textContent = key.join(" ");
    box.replaceChildren(svg);
    box.setAttribute("aria-label", "Measurements in pixels. " + rows.map(([name, value]) => name + " " + n(value)).join(", ") + ".");
    panel.querySelector("tbody").replaceChildren(...rows.map(([name, value]) => {
      const row = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.className = "ps-0 pe-2 py-2 border-t border-neutral-5 text-start font-medium";
      heading.textContent = name;
      const cell = document.createElement("td");
      cell.className = "py-2 border-t border-neutral-5 text-end tabular-nums";
      cell.textContent = n(value);
      row.append(heading, cell);
      return row;
    }));
  }

  let frame;
  function schedule() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(draw);
  }
  const resize = new ResizeObserver(schedule);
  resize.observe(target);
  resize.observe(box);
  const field = target.querySelector("input.grow");
  if (field) resize.observe(field);
  const changes = new MutationObserver(schedule);
  changes.observe(target, { subtree: true, childList: true, attributes: true });
  changes.observe(document.documentElement, { attributeFilter: ["dir"] });
  panel.stopMeasuring = () => {
    resize.disconnect();
    changes.disconnect();
    cancelAnimationFrame(frame);
  };
  draw();
}
