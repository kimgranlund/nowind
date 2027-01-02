(() => {
  const head = document.querySelector("[data-home-header]");
  const bar = document.querySelector("[data-bar]");
  const summary = bar.querySelector("summary");
  const menu = bar.querySelector("nav");
  const rail = document.querySelector("[data-rail]");
  const here = bar.querySelector("[data-here]");
  const links = [...document.querySelectorAll("[data-spy]")];
  const items = [...new Set(links.map(a => document.getElementById(a.hash.slice(1))).filter(Boolean))];
  let previous;

  // The open menu pushes the article down but closes before an anchor jump.
  const collapsedHeight = () => bar.offsetHeight - (bar.open ? menu.offsetHeight : 0);

  function sync() {
    const start = head.offsetHeight + collapsedHeight() + 20;
    const current = items.find(el => "#" + el.id === location.hash);
    const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 1;
    const active = atEnd && current && current.getBoundingClientRect().top >= start - 20
      ? current : items.filter(el => el.getBoundingClientRect().top <= start).at(-1) || items[0];
    if (active === previous) return;
    previous = active;
    for (const link of links) {
      if (link.hash === "#" + active.id) {
        link.setAttribute("aria-current", "location");
        here.textContent = link.textContent;
      } else link.removeAttribute("aria-current");
    }
  }

  function align() {
    document.documentElement.style.setProperty("--bar-offset", head.offsetHeight + "px");
    document.documentElement.style.scrollPaddingTop = head.offsetHeight + collapsedHeight() + 14 + "px";
    sync();
  }

  bar.addEventListener("click", event => {
    if (event.target.closest("a")) bar.open = false;
  });
  bar.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      bar.open = false;
      summary.focus();
    }
  });
  bar.setAttribute("data-ready", "");
  const observer = new ResizeObserver(align);
  observer.observe(head);
  observer.observe(bar);
  addEventListener("scroll", sync, { passive: true });
  addEventListener("hashchange", sync);
  align();
  const active = rail.querySelector("[aria-current=page]");
  if (active && active.offsetTop > rail.clientHeight / 3) rail.scrollTop = active.offsetTop - 45;
})();
