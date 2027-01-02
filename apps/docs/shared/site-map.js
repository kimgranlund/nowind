// The site map page: tiles or a list, one search for both, and the way back. The pages, their groups and their pictures
// are in the HTML (apps/docs/build/site-map.mjs), so without this script the page is a list of links.
(() => {
  const map = document.querySelector("[data-map]");
  if (!map) return;
  const all = (what, from = map) => [...from.querySelectorAll(what)], one = (what) => map.querySelector(what);
  const input = one("[data-map-search]"), count = one("[data-map-count]"), none = one("[data-map-none]"), views = all("[data-map-view]");
  // Bulk changes to [hidden] make WebKit recheck the linked control
  // selectors for every result. Keep the filter state local to the map.
  const excluded = "data-filtered-out";
  const groups = all("[data-map-group]").map((el) => {
    const link = one(`[data-map-rail] a[href="#${el.id}"]`);
    return { el, link, number: link.querySelector("[data-map-number]"), pages: all("[data-map-page]", el).map((a) => ({ a, item: a.parentElement, word: a.querySelector("[data-map-name]"), name: a.querySelector("[data-map-name]").textContent, about: a.dataset.about })) };
  });
  const pages = groups.flatMap((g) => g.pages);
  const kept = { get(key) { try { return localStorage.getItem(key); } catch { return null; } }, set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage is off: not remembered */ } } };

  // A picture is made when its tile comes near: a page holds more than two hundred.
  const near = new IntersectionObserver((seen) => {
    for (const { target, isIntersecting } of seen) {
      if (!isIntersecting) continue;
      near.unobserve(target);
      const template = target.querySelector("template"), picture = document.createElement("span");
      picture.dataset.mapPicture = "";
      picture.setAttribute("aria-hidden", "true");
      picture.inert = true;
      picture.append(template.content);
      template.replaceWith(picture);
    }
  }, { rootMargin: "400px" });

  // The group being read, so a change of view keeps it at the top. In a list with columns several groups cross that line:
  // there it is the one that starts nearest to it.
  const line = () => one("[data-map-bar]").getBoundingClientRect().bottom;
  let last = null, stood = 0;
  function at() {
    const y = line(), seen = last && !last.el.hasAttribute(excluded) && last.el.getBoundingClientRect(), open = groups.filter((g) => !g.el.hasAttribute(excluded)).map((g) => ({ g, box: g.el.getBoundingClientRect() }));
    // The page hasn't been scrolled since a group was shown, so that is the one, also where the page is too short to bring
    // it to the line, or a late font moved it.
    if (seen && Math.abs(scrollY - stood) < 2) return last;
    // At the end of the page the last groups can't reach the line, so the one last shown counts while it is in view.
    if (seen && seen.bottom > y && seen.top < innerHeight && scrollY + innerHeight >= document.documentElement.scrollHeight - 2) return last;
    // A group with less of its pages in view than a name takes has been read: the next one is on the page then.
    if (new Set(open.map(({ box }) => Math.round(box.left))).size < 2) return (open.find(({ g }) => g.el.querySelector("ul").getBoundingClientRect().bottom > y + 40) || open.at(-1))?.g;
    const off = ({ g, box }) => Math.abs(box.top - y) - (g === last ? 8 : 0);
    return open.sort((a, b) => off(a) - off(b))[0]?.g;
  }
  // A group chosen at the side may be in view already in the list, so its name is colored too.
  function show(g, chosen = false) {
    last?.el.removeAttribute("data-map-chosen");
    last = g;
    g.el.toggleAttribute("data-map-chosen", chosen);
    g.el.scrollIntoView({ block: "start", behavior: "instant" });
    stood = scrollY;
  }
  function look(view, keep = true) {
    const group = keep && (scrollY > 0 || last) && at();
    map.dataset.map = view;
    for (const b of views) b.setAttribute("aria-pressed", b.dataset.mapView === view);
    if (view === "tiles") for (const { a } of pages) if (a.querySelector("template")) near.observe(a);
    if (group) show(group, group.el.hasAttribute("data-map-chosen"));
  }

  // Names first. Only when no name has the word are the descriptions read, and then the line that has it is shown.
  const wide = matchMedia("(min-width: 768px)");
  const detail = document.createElement("span");
  detail.textContent = ", by description";
  const fitCount = () => detail.classList.toggle("sr-only", !wide.matches);
  wide.addEventListener("change", fitCount);
  fitCount();
  let found = pages;
  function search() {
    const q = input.value.trim().toLowerCase(), has = (text) => text.toLowerCase().includes(q);
    const named = pages.filter((p) => has(p.name)), about = q && !named.length;
    found = about ? pages.filter((p) => has(p.about)) : named;
    const hits = new Set(found);
    for (const p of pages) {
      p.item.toggleAttribute(excluded, !hits.has(p));
      const i = q && !about ? p.name.toLowerCase().indexOf(q) : -1;
      if (i < 0) p.word.textContent = p.name;
      else {
        const mark = document.createElement("mark");
        mark.textContent = p.name.slice(i, i + q.length);
        p.word.replaceChildren(p.name.slice(0, i), mark, p.name.slice(i + q.length));
      }
      p.a.querySelector("[data-map-line]")?.remove();
      if (!about || !hits.has(p)) continue;
      const line = document.createElement("span");
      line.dataset.mapLine = "";
      line.className = "text-sm fg-neutral-11";
      line.textContent = p.about;
      p.a.append(line);
    }
    for (const g of groups) {
      const n = g.pages.filter((p) => hits.has(p)).length;
      g.el.toggleAttribute(excluded, !n);
      g.number.textContent = n || "";
      g.link.toggleAttribute("data-empty", !n);
      g.link.inert = !n;
    }
    none.hidden = !!found.length;
    none.textContent = found.length ? "" : `Nothing matches “${input.value.trim()}”. Try a shorter word.`;
    count.textContent = q ? `${found.length} of ${pages.length}` : `${pages.length} pages`;
    if (about && found.length) count.append(detail);
  }

  // The way back: to the page this one was opened from, where the reader left it. Opened on its own, to the docs.
  const close = document.querySelector("[data-site-map-close]");
  let from = null;
  try { const url = new URL(document.referrer); if (url.origin === location.origin && url.pathname !== location.pathname) from = url; } catch { /* no referrer */ }
  if (from) close.href = from.href;
  // Marked as the first page of its tab, since later history.length counts the pages the reader came back from too.
  if (history.length < 2) history.replaceState({ first: true }, "");
  close.addEventListener("click", (e) => {
    if (!from || history.state?.first || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    history.back();
  });
  const here = from && pages.find((p) => p.a.pathname.replace(/index\.html$/, "") === from.pathname.replace(/index\.html$/, ""));
  if (here) {
    const note = document.createElement("span");
    note.dataset.mapHere = "";
    note.className = "text-xs fg-accent-1-11";
    note.textContent = "You were here";
    here.a.setAttribute("aria-current", "location");
    here.a.append(note);
  }

  for (const b of views) b.addEventListener("click", () => { look(b.dataset.mapView); kept.set("nowind-site-map", b.dataset.mapView); });
  const typed = () => { search(); last?.el.removeAttribute("data-map-chosen"); last = null; scrollTo({ top: 0, behavior: "instant" }); };
  input.addEventListener("input", typed);
  input.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Enter" && input.value.trim() && found.length) { e.preventDefault(); found[0].a.click(); }
    else if (e.key === "ArrowDown" && found.length) { e.preventDefault(); found[0].a.focus(); }
    else if (e.key === "Escape") { e.preventDefault(); if (input.value) { input.value = ""; typed(); } else close.click(); }
  });
  // A group shown while the page still loads is shown again when a stylesheet or a font may have moved it. A person who has done
  // anything since stays where they are.
  let turn = 0;
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown"]) addEventListener(type, () => { turn++; }, { passive: true, capture: true });
  const settle = (g) => {
    const mine = turn, place = () => requestAnimationFrame(() => { if (turn === mine && !g.el.hasAttribute(excluded)) { measure(); show(g, g.el.hasAttribute("data-map-chosen")); } });
    const fonts = () => document.fonts.ready.then(place);
    if (document.readyState !== "complete") addEventListener("load", () => { place(); requestAnimationFrame(fonts); }, { once: true });
    else if (document.fonts.status === "loading") fonts();
  };
  // A group's link moves the page without a step in the history, so the way back stays one step. The focus goes along, as it
  // does without this script, so the Tab key goes on inside the group.
  for (const g of groups) g.link.addEventListener("click", (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); history.replaceState(history.state, "", g.link.hash); show(g, true); settle(g);
    const name = g.el.querySelector("h2");
    name.tabIndex = -1;
    name.addEventListener("blur", () => name.removeAttribute("tabindex"), { once: true });
    name.focus({ preventScroll: true });
  });

  // Firefox leaves a tile that takes the focus where it is while some of it shows, also when the bars cover its top
  // or its name is below the page.
  one("[data-map-groups]").addEventListener("focusin", ({ target }) => requestAnimationFrame(() => {
    if (!target.matches("[data-map-page]:focus-visible")) return;
    const box = target.getBoundingClientRect(), over = box.top < line();
    if (over || box.bottom > innerHeight) target.scrollIntoView({ block: over ? "start" : "end", behavior: "instant" });
  }));

  // On a phone the groups are a strip that scrolls sideways. On a wide page the end of the page pushes them up under the bars.
  one("[data-map-rail]").addEventListener("focusin", ({ target }) => {
    target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    const over = line() + 4 - target.getBoundingClientRect().top;
    if (over > 0 && target.matches(":focus-visible")) scrollBy({ top: -over, behavior: "instant" });
  });

  for (const el of all("[data-map-tools]")) el.hidden = false;
  // The two bars that stay above the pages grow with the text size and wrap on a phone.
  const bars = { "--map-top": document.querySelector("[data-home-header]").parentElement, "--map-bar": one("[data-map-bar]") };
  const measure = () => { for (const [name, el] of Object.entries(bars)) map.style.setProperty(name, el.offsetHeight + "px"); };
  const sized = new ResizeObserver(measure);
  for (const el of Object.values(bars)) sized.observe(el);
  measure();
  look(kept.get("nowind-site-map") === "list" ? "list" : "tiles", false);
  const returned = performance.getEntriesByType("navigation")[0]?.type === "back_forward";
  const first = returned ? null : location.hash ? groups.find((g) => "#" + g.el.id === location.hash) : groups.find((g, i) => i && g.pages.includes(here));
  if (first) {
    // WebKit runs this before the stylesheets apply, so the place is only known once the page has loaded.
    show(first);
    settle(first);
  }
  if (matchMedia("(hover: hover)").matches && !returned) input.focus({ preventScroll: true });
})();
