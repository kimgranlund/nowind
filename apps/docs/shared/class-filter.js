// The static page contains every row. Filters are shareable, and a fragment
// takes precedence over a filter that would hide the linked class or group.
{
  // Bulk changes to [hidden] make WebKit recheck linked control
  // selectors on every row. Use the same filter state as the Site map.
  const excluded = "data-filtered-out";
  const byId = id => document.getElementById(id);
  const input = byId("class-filter");
  const count = byId("class-count");
  const groups = byId("groups");
  const clear = byId("clear-filter");
  const empty = byId("no-matches");
  const other = byId("other-classes");
  const exact = byId("class-match");
  const packs = [...document.querySelectorAll("[data-filter-pack]")];
  const sections = [...document.querySelectorAll("[data-classes]")].map(section => ({
    section, counter: section.querySelector("[data-group-count]"),
    rows: [...section.querySelectorAll("[data-row]")].map(row => ({
      row, name: row.firstElementChild.firstChild.textContent.slice(1).trim(),
      declaration: row.children[1].textContent.toLowerCase()
    }))
  }));
  const back = document.createElement("a");
  back.href = "#class-filter";
  back.className = "col-span-12 text-sm fg-accent-1-11";
  back.textContent = "Back to filter";
  let pack = "";
  function filter() {
    const q = input.value.trim().toLowerCase();
    // ".p-2" accepts selector syntax. A dot alone searches for a literal
    // period in the name or declaration, as in p-2.5 or opacity: 0.5.
    const query = q.replace(/^\.(?=.)/, "");
    const active = !!(q || pack);
    let shown = 0;
    exact.hidden = true;
    for (const b of packs) b.setAttribute("aria-pressed", String(b.dataset.filterPack === pack));
    for (const { section, counter, rows } of sections) {
      let n = 0;
      for (const { row, name, declaration } of rows) {
        const matches = (!pack || row.dataset.pack === pack) &&
          (!q || name.toLowerCase().includes(query) || declaration.includes(q));
        row.toggleAttribute(excluded, !matches);
        if (!matches) continue;
        n++;
        if (query === name.toLowerCase()) {
          exact.href = "#" + row.id;
          exact.textContent = "Jump to ." + name;
          exact.hidden = false;
        }
      }
      section.toggleAttribute(excluded, !n);
      counter.textContent = n + (n === 1 ? " class" : " classes");
      shown += n;
    }
    groups.hidden = active;
    clear.hidden = !active;
    empty.hidden = !!shown;
    const link = new URL(other.getAttribute("href"), location.href);
    link.search = "";
    if (q) link.searchParams.set("q", input.value.trim());
    other.href = link.href;
    count.textContent = active ? shown + (shown === 1 ? " match" : " matches") : count.dataset.all;
  }

  function update() {
    back.parentElement?.classList.remove("bg-accent-1-3");
    back.remove();
    const url = new URL(location.href);
    if (input.value.trim()) url.searchParams.set("q", input.value.trim());
    else url.searchParams.delete("q");
    if (pack) url.searchParams.set("pack", pack);
    else url.searchParams.delete("pack");
    url.hash = "";
    history.replaceState(history.state, "", url);
    filter();
  }

  function restore() {
    const params = new URLSearchParams(location.search);
    input.value = params.get("q") || "";
    pack = packs.find(b => b.dataset.filterPack === params.get("pack"))?.dataset.filterPack || "";
    filter();
    back.parentElement?.classList.remove("bg-accent-1-3");
    back.remove();
    const target = byId(location.hash.slice(1));
    if (target?.closest(`[hidden], [${excluded}]`) && (target === groups || target.closest("[data-classes]"))) {
      // Reveal the linked target without rewriting the URL. Back to filter
      // changes only the fragment, so restore() can recover the original search.
      input.value = pack = "";
      filter();
      target.scrollIntoView();
    }
    if (target?.hasAttribute("data-row")) {
      target.classList.add("bg-accent-1-3");
      target.append(back);
    }
  }
  input.addEventListener("input", update);
  clear.addEventListener("click", () => {
    input.value = pack = "";
    update();
    input.focus();
  });
  for (const button of packs) button.addEventListener("click", () => {
    pack = button.dataset.filterPack;
    update();
  });
  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", restore);
  window.addEventListener("pageshow", restore);
  byId("class-tools").hidden = false;
  restore();
}
