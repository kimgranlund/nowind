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
    const [light, dark] = ["light", "dark"].map((mode) => inputs.find((i) => i.dataset.themeInput === `${name}-${mode}`).value);
    tokens[`--${name === "accent" ? "accent-1" : name}-seed`] = light === dark ? light : `light-dark(${light}, ${dark})`;
    press(null);
    show();
  });
  tokens = { ...themes.find((theme) => theme.id === "harbor").tokens };
  lab.hidden = false;
})();
