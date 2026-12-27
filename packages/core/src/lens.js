// Nowind's glass lens: refraction for the .lens class, after Apple's Liquid Glass. Link it on any page that uses
// material-glass with lens (<script src=".../dist/js/nowind.lens.js" defer>); without it glass keeps its blur. It sets
// data-lens on the root ("on" where it runs), draws a displacement map per .lens element at its size and corner radius,
// and follows elements added, resized or given the class later. window.nowindLens.refresh() redraws every lens.
// The lens, after Apple's Liquid Glass: each .lens element gets its own displacement map, drawn at its size and corner
// radius. A pixel inside the rim band shows the backdrop from further in, along the edge's inward normal, by an amount
// that grows towards the edge (a convex rim); the centre is untouched. Red, green and blue bend by slightly different
// amounts, so the rim fringes. Only Chromium applies an SVG filter in backdrop-filter, so the lens runs there, and not
// when the reader asks for less transparency; elsewhere glass keeps its blur. Elements marked data-lens-label say which.
(() => {
const start = () => {
  if (window.nowindLens) return;
  window.nowindLens = { refresh() {} };
  const chromium = navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand)) || (/Chrome\//.test(navigator.userAgent) && !/CriOS/.test(navigator.userAgent));
  const on = chromium && !matchMedia("(prefers-reduced-transparency: reduce)").matches;
  document.documentElement.dataset.lens = on ? "on" : "off";
  document.querySelectorAll("[data-lens-label]").forEach((el) => { el.textContent = on ? "Lens on" : "Lens off: this browser can't refract, so glass shows its blur"; });
  if (!on) return;

  const NS = "http://www.w3.org/2000/svg";
  const host = document.createElementNS(NS, "svg");
  host.setAttribute("width", "0"); host.setAttribute("height", "0"); host.setAttribute("aria-hidden", "true");
  host.style.position = "absolute";
  document.body.append(host);
  let n = 0;

  function map(w, h, r, band, shift) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d"), img = ctx.createImageData(w, h), d = img.data;
    const hx = w / 2, hy = h / 2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hx, py = y + 0.5 - hy;
      const qx = Math.abs(px) - (hx - r), qy = Math.abs(py) - (hy - r);
      let dist, nx, ny;
      if (qx > 0 && qy > 0) { const l = Math.hypot(qx, qy) || 1; dist = l - r; nx = qx / l; ny = qy / l; }
      else if (qx > qy) { dist = qx - r; nx = 1; ny = 0; } else { dist = qy - r; nx = 0; ny = 1; }
      const depth = -dist, s = Math.min(Math.max(depth / band, 0), 1);
      // Refraction through a rounded-sm glass edge: the surface is a quarter circle across the band, and the bend follows
      // its slope, steep at the rim and easing towards the flat centre.
      const z = Math.sqrt(Math.max(1 - (1 - s) * (1 - s), 1e-4));
      const m = depth > 0 && s < 1 ? Math.min(((1 - s) / z) * 0.35, 1) : 0;
      // feDisplacementMap reads the backdrop at p + scale·(map − ½), so a negative offset towards the centre shows the
      // backdrop from further in: the rim bends inward and the whole body magnifies slightly (6%), as a thick lens does.
      const zoom = 0.06 / shift;
      const dx = Math.max(-1, Math.min(1, -Math.sign(px) * nx * m - px * zoom)), dy = Math.max(-1, Math.min(1, -Math.sign(py) * ny * m - py * zoom));
      const i = (y * w + x) * 4;
      d[i] = 128 + 127 * dx; d[i + 1] = 128 + 127 * dy; d[i + 2] = 128; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  function build(el) {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (!w || !h) return;
    const r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
    const band = Math.max(Math.min(Math.max(r, 16), 0.32 * Math.min(w, h)), 6);
    const shift = Math.min(band * 0.7, 28);
    const id = el.dataset.lensId || (el.dataset.lensId = `nowind-lens-${++n}`);
    let f = host.querySelector(`#${id}`);
    if (!f) { f = document.createElementNS(NS, "filter"); f.id = id; host.append(f); }
    for (const [k, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB" })) f.setAttribute(k, String(v));
    const disp = (k, res) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${(2 * shift * k).toFixed(2)}" xChannelSelector="R" yChannelSelector="G" result="${res}"/>`;
    f.innerHTML = `<feImage href="${map(w, h, r, band, shift)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>`
      + disp(1, "dr") + disp(1.06, "dg") + disp(1.12, "db")
      + `<feColorMatrix in="dr" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cr"/>`
      + `<feColorMatrix in="dg" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cg"/>`
      + `<feColorMatrix in="db" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="cb"/>`
      + `<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen"/>`;
    el.style.setProperty("--_lens-filter", `url(#${id})`);
  }

  const seen = new WeakMap();
  const ro = new ResizeObserver((entries) => entries.forEach((e) => {
    const k = `${Math.round(e.target.offsetWidth)}x${Math.round(e.target.offsetHeight)}`;
    if (seen.get(e.target) !== k) { seen.set(e.target, k); build(e.target); }
  }));
  const watched = new WeakSet();
  const watch = (root) => { for (const el of root.querySelectorAll?.(".lens") || []) if (!watched.has(el)) { watched.add(el); ro.observe(el); } if (root.classList?.contains("lens") && !watched.has(root)) { watched.add(root); ro.observe(root); } };
  watch(document);
  new MutationObserver((records) => records.forEach((r) => (r.type === "attributes" ? watch(r.target) : r.addedNodes.forEach((n) => n.nodeType === 1 && watch(n)))))
    .observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
  window.nowindLens.refresh = () => document.querySelectorAll(".lens").forEach((el) => { seen.delete(el); build(el); });
};
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true }); else start();
})();
