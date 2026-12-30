import { render } from "../../../packages/components/lib/render.mjs";

function palette(root) {
  const panel = root.querySelector('[role="dialog"]');
  const input = panel.querySelector("input");
  const list = panel.querySelector("ul");
  const filters = panel.querySelectorAll("[data-for=filter]");
  const open = root.querySelector("[data-open]");
  const preview = root.querySelector("output");
  const empty = root.querySelector("[role=status]");
  const options = [...list.querySelectorAll("[role=option]")];
  list.setAttribute("aria-label", "Results");
  list.after(empty);

  function highlight(active) {
    for (const option of options) {
      option.setAttribute("aria-selected", String(option === active));
      option.querySelector("[aria-hidden]").classList.toggle("invisible", option !== active);
    }
    if (active) input.setAttribute("aria-activedescendant", active.id);
    else input.removeAttribute("aria-activedescendant");
  }

  function search() {
    const query = input.value.trim().toLowerCase();
    const category = panel.querySelector('[aria-pressed="true"]')?.dataset.value;
    let heading;
    for (const row of list.children) {
      if (row.role === "presentation") {
        heading = row;
        heading.hidden = true;
      } else {
        const inGroup = !category || category === "All" || heading?.textContent === category;
        row.hidden = !inGroup || !row.dataset.value.toLowerCase().includes(query);
        if (heading && !row.hidden) heading.hidden = false;
      }
    }
    const shown = options.filter(option => !option.hidden);
    empty.textContent = shown.length ? "" : "No matches. Try a shorter search.";
    highlight(shown.find(option => option.getAttribute("aria-selected") === "true") || shown[0]);
  }

  function close() {
    panel.hidden = true;
    open.hidden = false;
    open.focus();
  }

  open.addEventListener("click", () => {
    open.hidden = true;
    panel.hidden = false;
    input.focus();
  });
  panel.querySelector('[aria-label="Close"]').addEventListener("click", close);
  input.addEventListener("input", search);
  for (const filter of filters) filter.addEventListener("click", () => {
    for (const item of filters) item.setAttribute("aria-pressed", String(item === filter));
    search();
    input.focus();
  });
  for (const option of options) option.addEventListener("click", () => {
    highlight(option);
    close();
    preview.textContent = option.dataset.value + " — " + ({
      "Trip plan": "Meet at the station at 9 a.m.",
      "Packing list": "Bring water and a rain jacket.",
      "Jo Patel": "Trip leader",
      "Lee Park": "Route planner",
    })[option.dataset.value];
  });
  panel.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.target !== input || !["ArrowDown", "ArrowUp", "Enter"].includes(event.key)) return;
    event.preventDefault();
    const shown = options.filter(option => !option.hidden);
    if (!shown.length) return;
    const index = shown.findIndex(option => option.getAttribute("aria-selected") === "true");
    if (event.key === "Enter") return shown[index].click();
    const step = event.key === "ArrowDown" ? 1 : -1;
    const next = shown[(index + step + shown.length) % shown.length];
    highlight(next);
    next.scrollIntoView({ block: "nearest" });
  });
  search();
}

function months(root) {
  const date = new Date(2026, 0, 1);
  const output = root.querySelector("output");
  for (const button of root.querySelectorAll("button")) {
    const hint = button.nextElementSibling;
    button.addEventListener("focus", () => { hint.hidden = false; });
    button.addEventListener("pointerenter", () => { hint.hidden = false; });
    button.addEventListener("keydown", event => {
      if (event.key === "Escape") hint.hidden = true;
    });
    button.addEventListener("click", () => {
      date.setMonth(date.getMonth() + (button.dataset.step === "back" ? -1 : 1));
      output.textContent = date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    });
  }
}

export function popups(c, entry) {
  if (entry.slug === "command-palette") {
    const files = [{ label: "Trip plan", icon: "file-text" }, { label: "Packing list", icon: "file-text" }];
    const grouped = {
      id: "doc-trip", label: "Search trip", value: "Trip plan",
      filters: ["All", "Files", "People"], filter: "All",
      items: [
        { kind: "heading", label: "Files" }, ...files,
        { kind: "heading", label: "People" }, { label: "Jo Patel", icon: "user" }, { label: "Lee Park", icon: "user" },
      ],
    };
    const search = props => `<div class="space-y-4">
  <button type="button" data-open hidden aria-haspopup="dialog" class="inline-flex items-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-11 hover:fg-neutral-12 text-base font-medium cursor-pointer"><span>Open search</span></button>
  ${render(c, props)}
  <p role="status" class="text-base fg-neutral-11 px-6"></p>
  <output class="block"></output>
</div>`;
    return {
      panel: true,
      cases: [
        { title: "Files and people", note: "Choose People to narrow the list, then type a name. Select a result to read its preview here.", html: search(grouped) },
        { title: "Files only", note: "Skip the filters for a single collection. Try the arrow keys and Enter to open a file.", html: search({ id: "doc-files", label: "Find a file", items: files, value: "Packing list" }) },
        { title: "No matches", note: "With no active result, Enter does nothing. Clear the search to bring the groups back.", html: search({ ...grouped, query: "tickets", value: undefined }) },
      ],
      measure: '[role="dialog"] > div:first-child',
      geometry: "The search row leaves six units before the magnifying glass and three after Close. Each result has room for an icon at the start and the Enter mark at the end.",
      tokens: {
        "--neutral-1": "Fills the panel and colors the selected label.",
        "--neutral-12": "Fills the selected row and pressed filter.",
        "--neutral-6": "Draws the panel edge, dividers and key outlines.",
      },
      enhance: palette,
    };
  }
  if (entry.slug === "tooltip") {
    const next = render(c, { id: "doc-next", label: "Next month", icon: "caret-right" });
    const previous = render(c, { id: "doc-prev", label: "Previous month", icon: "caret-left" }).replace("<button ", '<button data-step="back" ');
    const month = '<output class="text-base font-medium">January 2026</output>';
    const row = content => `<div class="flex flex-wrap items-center gap-3 pb-10">${content}</div>`;
    return {
      cases: [
        { title: "One action", note: "Hover over the arrow or Tab to it to see its name. Press Enter or Space to advance the month.", html: row(next + month) },
        { title: "Paired actions", note: "Give each arrow its own label and hint ID. Move focus between them to check which way each one goes.", html: row(previous + next + month) },
        { title: "At the end edge", note: "Align the hint with the end of the button when space is tight. This example changes the placement utility directly.", html: row(month + next.replace("start-0", "end-0")) },
      ],
      measure: "button",
      geometry: "The square button fits one icon cell. The hint starts one unit below the button and sits outside the row, so showing it leaves the month in place.",
      tokens: {
        "--neutral-a2": "Fills the button at rest.",
        "--neutral-12": "Colors the icon and fills the hint.",
        "--neutral-1": "Colors the hint text.",
      },
      enhance: months,
    };
  }
  if (entry.slug === "popover-card") {
    const person = { ...c.examples[0].props, id: "doc-reviewer", text: "Reviews the sales forecast." };
    const team = { id: "doc-team", name: "Finance", initials: "FI", meta: "Budget planning" };
    return {
      cases: [
        { title: "Reviewer", note: "Press the name to check the reviewer’s role. Escape or a press outside closes the card.", props: person },
        { title: "Two names", note: "Give each card a different ID. Opening the second card dismisses the first.", html: `<div class="text-base">${render(c, person)} from ${render(c, team)} reviewed the forecast.</div>` },
        { title: "Hover preview", note: "Try hovering or moving keyboard focus to the name. Browsers that support interestfor show a preview after a short pause.", props: { ...team, hover: true } },
      ],
      measure: "button",
      geometry: "The name has no padding or visible border. Inside the card, a four-unit gap separates the initials from the text, with one unit between lines.",
      tokens: {
        "--accent-1-11": "Colors the name before hover.",
        "--neutral-1": "Fills the card.",
        "--accent-2-9": "Fills the initials circle.",
        "--accent-2-contrast": "Colors the initials.",
      },
    };
  }
}
