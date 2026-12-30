import { render } from "../../../packages/components/lib/render.mjs";

// Keep scrolling native. Make the list reachable even without CSS buttons or markers.
function focusSlides(root) {
  const list = root.querySelector("ul");
  list.tabIndex = 0;
  list.setAttribute("role", "list");
}

function slides(cards, prefix) {
  return cards.map(([icon, title, detail], i) => `<article class="grow space-y-1 p-6 rounded-md bg-accent-${i + 1}-3 border border-transparent">
  <i aria-hidden="true" class="icon ph-bold ph-${icon} size-6 fg-accent-${i + 1}-11"></i>
  <h3${prefix ? ` id="${prefix}-${i}"` : ""} class="text-lg font-semibold">${title}</h3>
  <p class="text-base fg-neutral-11">${detail}</p>
</article>`);
}

// A CSS marker takes its accessible name from its list item. The contract has no
// prop for that attribute, so link each item to its heading in the Utility HTML.
function markedSlides(contract, props, prefix, cards) {
  const c = structuredClone(contract);
  const list = c.root.children[0];
  list.attrs.role = "list";
  list.attrs.tabindex = "0";
  list.wrap.attrs = { "aria-labelledby": prefix + "-{index}" };
  return render(c, { ...props, children: slides(cards, prefix) });
}

function sortRows(root) {
  const table = root.querySelector("table");
  const body = table.tBodies[0];
  const headers = table.querySelectorAll("thead th");
  const status = root.querySelector("[role=status]");
  headers.forEach((header, column) => {
    const button = header.querySelector("button");
    button.disabled = false;
    button.addEventListener("click", () => {
      const reverse = header.getAttribute("aria-sort") === "ascending";
      const order = reverse ? "descending" : "ascending";
      const rows = [...body.rows];
      rows.sort((a, b) => {
        const x = a.cells[column], y = b.cells[column];
        const diff = x.dataset.value === undefined
          ? x.textContent.localeCompare(y.textContent)
          : Number(x.dataset.value) - Number(y.dataset.value);
        return reverse ? -diff : diff;
      });
      body.append(...rows);
      for (const cell of headers) {
        if (cell === header) cell.setAttribute("aria-sort", order);
        else cell.removeAttribute("aria-sort");
        const icon = cell === header ? (reverse ? "down" : "up") : "up-down";
        cell.querySelector("i").className = "icon ph-bold ph-caret-" + icon + " p-0.5";
      }
      status.textContent = "Sorted by " + button.textContent + ", " + order + ".";
    });
  });
}

function sortable(label, columns, rows) {
  const header = (text, end) => {
    const icon = `<i class="icon ph-bold ph-caret-${end ? "up-down" : "up"} p-0.5" aria-hidden="true"></i>`;
    const button = `<button type="button" disabled class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-neutral-12 text-sm font-medium cursor-pointer">${end ? icon : ""}<span>${text}</span>${end ? "" : icon}</button>`;
    return `<th scope="col"${end ? "" : ' aria-sort="ascending"'} class="py-2 ${end ? "ps-4 pe-5 text-end" : "ps-5 pe-4 text-start"}">${button}</th>`;
  };
  return `<div class="rounded-md bg-neutral-0 border border-transparent overflow-x-auto">
  <table class="w-full" aria-label="${label}">
    <thead>
      <tr>
        ${columns.map(header).join("\n        ")}
      </tr>
    </thead>
    <tbody>
${rows.map(([name, value, display = value]) => `      <tr>
        <td class="py-2 ps-5 pe-4 border-t border-neutral-2">${name}</td>
        <td data-value="${value}" class="py-2 ps-4 pe-5 border-t border-neutral-2 text-end tabular-nums whitespace-nowrap">${display}</td>
      </tr>`).join("\n")}
    </tbody>
  </table>
  <p role="status" class="sr-only"></p>
</div>`;
}

export function gallery(c, entry) {
  if (entry.slug === "carousel") return {
    measure: "ul",
    geometry: "Each slide takes three quarters of the list width. A gap of four spacing units leaves part of the next slide in view. The diagram measures the visible list.",
    tokens: {
      "--neutral-1": "Fills the navigation buttons.",
      "--neutral-6": "Colors the inactive dots and the button borders.",
      "--neutral-12": "Marks the current slide’s dot.",
      "--radius-units": "Sets the corner radius of the slide cards.",
    },
    cases: [
      {
        title: "Buttons and dots",
        note: "Tab to the list and use the arrow keys to explore the walks. Where supported, use Next to advance or choose a dot to jump to a walk.",
        html: markedSlides(c, { label: "Weekend walks" }, "doc-walk", [
          ["tree", "Pine ridge", "4 km along a shaded path."],
          ["waves", "West beach", "2 km on the sand at low tide."],
          ["mountains", "Eagle peak", "7 km with a steep final climb."],
        ]),
      },
      {
        title: "Buttons only",
        note: "Hide the dots when each slide already tells readers where they are in a short sequence. Scroll through the three days.",
        enhance: focusSlides,
        props: { label: "Three-day forecast", dots: false, children: slides([
          ["cloud", "Friday", "Cloudy with a high of 18 °C."],
          ["sun", "Saturday", "Clear skies and a high of 21 °C."],
          ["cloud-rain", "Sunday", "Light rain and a high of 16 °C."],
        ]) },
      },
      {
        title: "Dots only",
        note: "Leave the edges clear of buttons. Each dot takes its name from the corresponding heading through aria-labelledby on the list item. You can still swipe or use the arrow keys with the list in focus.",
        html: markedSlides(c, { label: "Evening workshops", keys: false }, "doc-workshop", [
          ["pencil", "Drawing", "Mondays in the studio."],
          ["camera", "Photography", "Tuesdays in the garden."],
          ["paint-brush", "Painting", "Thursdays in the hall."],
        ]),
      },
    ],
  };
  if (entry.slug === "rich-text") return {
    measure: "article",
    geometry: "The article fills the space available up to max-w-text. The prose styles separate blocks with a larger gap than the one between list items.",
    tokens: {
      "--flow-gap": "Separates paragraphs and other blocks.",
      "--list-indent": "Indents the steps in an ordered list.",
      "--quote-border": "Colors the line beside the quotation.",
      "--pre-bg": "Fills the code block.",
    },
    cases: [
      {
        title: "Numbered steps",
        note: "Use an ordered list when the sequence matters. Keep the heading and introduction outside the list so the numbering starts with the first action.",
        html: `<article data-prose class="max-w-text">
  <h3 class="text-lg font-semibold">Reserve a studio</h3>
  <p>Members can book up to <strong>two hours</strong> at a time.</p>
  <ol>
    <li>Choose a date in the calendar.</li>
    <li>Pick a free slot in Studio A or B.</li>
    <li>Confirm the booking with your member number.</li>
  </ol>
</article>`,
      },
      {
        title: "Quotation",
        note: "Put the speaker’s words in a blockquote and the credit in a separate paragraph. The data-prose attribute applies the same styles as the prose class.",
        html: `<article data-prose class="max-w-text">
  <h3 class="text-lg font-semibold">Inside the print shop</h3>
  <blockquote>
    <p>We hang the first print by the window. In daylight you can see where the ink went on too thick.</p>
  </blockquote>
  <p>Mira Chen, printmaker</p>
</article>`,
      },
      {
        title: "Code sample",
        note: "Use inline code for a filename. Keep the long command in a separate block. On narrow screens, focus the block and use the arrow keys to read the full line.",
        html: `<article data-prose class="max-w-text">
  <h3 class="text-lg font-semibold">Check a page</h3>
  <p>Run the linter on <code>index.html</code> before publishing.</p>
  <pre tabindex="0" role="region" aria-label="Lint command"><code class="whitespace-pre">npx -p nowind-ui nowind-lint --page index.html</code></pre>
</article>`,
      },
    ],
  };
  if (entry.slug === "sortable-table") return {
    panel: true,
    measure: "th",
    enhance: sortRows,
    geometry: "The diagram measures the first header cell. It has five spacing units at the table edge, four toward the next column and two above and below the button.",
    tokens: {
      "--neutral-0": "Fills the table surface.",
      "--neutral-2": "Separates the rows.",
      "--neutral-8": "Colors the heading labels and arrows.",
      "--neutral-12": "Colors a heading on hover.",
    },
    cases: [
      {
        title: "Names and counts",
        note: "Tab to Seats and press Enter to put 7 before 12. Press Space to reverse the order. Choose Name to return to alphabetical order.",
        html: sortable("Seats by team", ["Name", "Seats"], [["Design", 48], ["Editorial", 12], ["Research", 7]]),
      },
      {
        title: "Currency",
        note: "Sort by Balance. Each cell keeps a number in data-value so a minus sign or a currency symbol in the displayed amount won’t change the order.",
        html: sortable("Account balances", ["Account", "Balance"], [
          ["Garden", 125, "$125.00"], ["Kitchen", -18.5, "−$18.50"], ["Workshop", 32, "$32.00"],
        ]),
      },
      {
        title: "Dates",
        note: "Choose Due to find the earliest deadline. Each cell stores the year, month and day as an eight-digit number so December sorts before January of the following year.",
        html: sortable("Print deadlines", ["Task", "Due"], [
          ["Bind", 20270108, "Jan 8, 2027"], ["Print", 20270103, "Jan 3, 2027"], ["Proof", 20261218, "Dec 18, 2026"],
        ]),
      },
    ],
  };
}
