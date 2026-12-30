import { render } from "../../../packages/components/lib/render.mjs";

// Keep the results in the document so each link works before the script runs.
function paginate(root) {
  const nav = root.querySelector("nav");
  const links = [...nav.querySelectorAll("[data-value]")];
  const results = [...root.querySelectorAll("[data-results]")];
  function arrow(action, target) {
    const link = nav.querySelector('[data-action="' + action + '"]');
    link.hidden = !target;
    if (target) link.href = target.hash;
    else link.removeAttribute("href");
  }
  function show(index) {
    links.forEach((link, i) => link.setAttribute("aria-current", i === index ? "page" : "false"));
    results.forEach((result, i) => { result.hidden = i !== index; });
    arrow("previous", links[index - 1]);
    arrow("next", links[index + 1]);
  }
  const initial = links.findIndex(link => link.hash === location.hash);
  show(initial < 0 ? links.findIndex(link => link.getAttribute("aria-current") === "page") : initial);
  nav.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const index = links.findIndex(page => page.hash === link.hash);
    show(index);
    results[index].focus();
  });
}

// Pagination takes labels, not destinations. Add fragment links only to the Utility example.
function seedCatalog(contract, current) {
  const catalog = ["Anise, Basil", "Chives, Dill", "Mint, Thyme"];
  const pages = catalog.map((_, i) => String(i + 1));
  const c = structuredClone(contract);
  const [previous, page, next] = c.root.children;
  page.attrs.href = "#doc-herbs-{item}";
  page.attrs["aria-label"] = "Page {item}";
  for (const [arrow, number] of [[previous, current - 1], [next, current + 1]]) {
    if (pages.includes(String(number))) arrow.attrs.href = "#doc-herbs-" + number;
    else {
      delete arrow.attrs.href;
      arrow.attrs.hidden = true;
    }
    arrow.children[0].attrs = { "aria-hidden": "true" };
  }
  return `<div class="flex flex-col items-start gap-4">
${catalog.map((herbs, i) => `  <div id="doc-herbs-${i + 1}" data-results tabindex="-1" class="space-y-1">
    <p class="text-base fg-neutral-11">Herbs ${2 * i + 1}–${2 * i + 2} of 6</p>
    <p class="text-base">${herbs}</p>
  </div>`).join("\n")}
  ${render(c, { pages, value: String(current) })}
</div>`;
}

export function wayfinding(c, entry) {
  if (entry.slug === "breadcrumbs") {
    const home = { label: "Nowind", href: "../" };
    const components = { label: "Components", href: "components-index.html" };
    return {
      measure: "ol",
      geometry: "One spacing unit separates each label from its caret and the caret from the next label. Each caret stays with its link when the list wraps.",
      tokens: {
        "--neutral-11": "Colors parent links at rest.",
        "--neutral-12": "Colors the current page and hovered links.",
        "--neutral-8": "Colors the caret between levels.",
      },
      cases: [
        {
          title: "Component page",
          note: "Tab to Nowind or Components and press Enter to visit that level. The trail ends with this page’s name.",
          props: { items: [home, components], current: "Breadcrumbs" },
        },
        {
          title: "One parent",
          note: "On the component index, the link home is enough. Leave off the separator after the current page.",
          props: { items: [home], current: "Components" },
        },
        {
          title: "Index section",
          note: "Forms links directly to its section of the component index. Narrow the window to see the longer trail wrap.",
          props: { items: [home, components, { label: "Forms", href: "components-index.html#forms" }], current: "Date and time field" },
        },
      ],
    };
  }
  if (entry.slug === "steps") {
    const checkout = current => ({
      items: ["Address", "Payment", "Review"].map((label, index) => ({
        label, state: index === current ? "current" : index < current ? "done" : "upcoming",
      })),
    });
    return {
      measure: "ol",
      geometry: "Each marker is six spacing units across. Three units separate it from the label. On narrow screens the list stacks vertically and the connecting lines disappear.",
      tokens: {
        "--neutral-12": "Fills completed markers and colors each label.",
        "--accent-1-8": "Outlines the current step.",
        "--accent-1-11": "Colors the current step number.",
        "--neutral-6": "Outlines upcoming steps.",
      },
      cases: [
        {
          title: "Payment in progress",
          note: "Address is complete, Payment is current and Review is still ahead. These are snapshots of checkout. Tab skips the list.",
          props: checkout(1),
        },
        {
          title: "Starting checkout",
          note: "Mark Address as current before the first field receives focus. Every step still shows its number.",
          props: checkout(0),
        },
        {
          title: "Order review",
          note: "Keep Review current until the order is placed. Both completed steps show checks in place of their numbers.",
          props: checkout(2),
        },
      ],
    };
  }
  if (entry.slug === "pagination") return {
    measure: "nav",
    geometry: "Page numbers and arrows occupy equal squares, eight spacing units on each side. The gap is one unit. The row gets shorter when an arrow is unavailable.",
    tokens: {
      "--neutral-12": "Fills the current page.",
      "--neutral-1": "Colors the current page number.",
      "--neutral-11": "Colors the other numbers and arrows at rest.",
      "--neutral-4": "Fills an unselected page on hover.",
    },
    enhance: paginate,
    cases: [
      {
        title: "Middle page",
        note: "Tab to a page number or arrow and press Enter to focus the new results. Without JavaScript, all three groups stay visible and the links jump to each group.",
        html: seedCatalog(c, 2),
      },
      {
        title: "First page",
        note: "Previous stays hidden until you move past page 1. Choose Next to see the second pair of herbs.",
        html: seedCatalog(c, 1),
      },
      {
        title: "Last page",
        note: "The last page has no Next link. Choose Previous to go back one page or jump straight to page 1.",
        html: seedCatalog(c, 3),
      },
    ],
  };
}
