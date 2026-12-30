// Palette seeds, "Try your own colors": puts the chosen colors on the preview's two regions and in the CSS under it.
(() => {
  const lab = document.querySelector("[data-theme-lab]"), preview = document.getElementById("theme-lab");
  if (!lab || !preview) return;
  const themes = JSON.parse(lab.querySelector("[data-theme-list]").textContent);
  const code = preview.parentElement.querySelector("[data-doc-code] code"), inputs = [...lab.querySelectorAll("[data-theme-input]")];
  const regions = [...preview.querySelectorAll("[data-theme-region]")], picks = [...lab.querySelectorAll("[data-theme-pick]")];
  let tokens = {};
  const show = () => {
    for (const region of regions) {
      region.removeAttribute("style");
      for (const [name, value] of Object.entries(tokens)) region.style.setProperty(name, value);
    }
    const lines = Object.entries(tokens).map(([name, value]) => `  ${name}: ${value};`);
    code.textContent = lines.length ? `:root {\n${lines.join("\n")}\n}` : "/* The default theme needs no CSS. */";
  };
  // What the page draws, as #rrggbb, so a well can hold a color written in any way.
  const hex = (region, token) => {
    const probe = document.createElement("span"), canvas = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    probe.style.color = `var(${token})`;
    region.append(probe);
    canvas.fillStyle = getComputedStyle(probe).color;
    probe.remove();
    canvas.fillRect(0, 0, 1, 1);
    return "#" + [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map((n) => n.toString(16).padStart(2, "0")).join("");
  };
  // The other way: a well only gives #rrggbb, and the CSS is written in oklch.
  const oklch = (value) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, z = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    const chroma = Number(Math.hypot(a, z).toFixed(3)), hue = chroma ? Math.round((Math.atan2(z, a) * 180) / Math.PI + 360) % 360 : 0;
    return `oklch(${Number((0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s).toFixed(3))} ${chroma} ${hue})`;
  };
  const fill = () => {
    for (const input of inputs) {
      const [name, mode] = input.dataset.themeInput.split("-");
      input.value = hex(regions[mode === "light" ? 0 : 1], `--${name === "accent" ? "accent-1" : name}-seed`);
    }
  };
  const press = (id) => { for (const pick of picks) pick.setAttribute("aria-pressed", String(pick.dataset.themePick === id)); };
  for (const pick of picks) pick.addEventListener("click", () => {
    tokens = { ...themes.find((theme) => theme.id === pick.dataset.themePick).tokens };
    press(pick.dataset.themePick);
    show();
    fill();
  });
  for (const input of inputs) input.addEventListener("input", () => {
    const [name] = input.dataset.themeInput.split("-");
    const [light, dark] = ["light", "dark"].map((mode) => inputs.find((i) => i.dataset.themeInput === `${name}-${mode}`).value).map(oklch);
    tokens[`--${name === "accent" ? "accent-1" : name}-seed`] = light === dark ? light : `light-dark(${light}, ${dark})`;
    press(null);
    show();
  });
  tokens = { ...themes.find((theme) => theme.id === "harbor").tokens };
  lab.hidden = false;
})();
