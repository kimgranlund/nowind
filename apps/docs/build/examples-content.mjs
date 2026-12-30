// The Utility example sorts plain text and whole numbers. Keep the header buttons in place for keyboard focus.
function sortTable(root) {
  const table = root.querySelector("table");
  const body = table.tBodies[0];
  const headers = table.tHead.rows[0].cells;
  const compare = new Intl.Collator("en", { numeric: true });
  for (const header of headers) {
    const button = header.querySelector("button");
    button.querySelector("i").setAttribute("aria-hidden", "true");
    button.addEventListener("click", () => {
      const reverse = header.getAttribute("aria-sort") === "ascending";
      const value = row => row.cells[header.cellIndex].textContent;
      const rows = [...body.rows].sort((a, b) => compare.compare(value(a), value(b)) * (reverse ? -1 : 1));
      body.replaceChildren(...rows);
      for (const row of rows) {
        for (const cell of row.cells) {
          cell.classList.toggle("border-b", row !== body.lastElementChild);
          cell.classList.toggle("border-neutral-2", row !== body.lastElementChild);
        }
      }
      for (const cell of headers) {
        const selected = cell === header;
        cell.setAttribute("aria-sort", selected ? (reverse ? "descending" : "ascending") : "none");
        const icon = cell.querySelector("i");
        icon.classList.toggle("ph-caret-up-down", !selected);
        icon.classList.toggle("ph-caret-down", selected && reverse);
        icon.classList.toggle("ph-caret-up", selected && !reverse);
      }
    });
  }
}

export function content(c, entry, { drawnWith }) {
  const sample = id => c.examples.find(item => item.id === id).props;
  if (entry.slug === "description-list") return {
    measure: "dl",
    geometry: "Below 640 px, each term sits above its value. From 640 px, the term takes one grid column and the value spans two. Six spacing units separate the columns and three separate the rows.",
    tokens: {
      "--font-body": "Sets the typeface for terms and values.",
      "--neutral-11": "Colors each term.",
      "--neutral-12": "Colors the values on the default surface.",
    },
    cases: [
      {
        title: "Plan details",
        note: "Narrow the window to put each term above its value. The seat count stays with the plan and renewal date.",
        props: sample("plan"),
      },
      {
        title: "Receipt totals",
        note: "Set figures on each amount so the digits take up equal space. Include the currency in the value.",
        props: { items: [
          { term: "Prints", value: "$24.00", figures: true },
          { term: "Shipping", value: "$4.50", figures: true },
          { term: "Total", value: "$28.50", figures: true },
        ] },
      },
      {
        title: "Print glossary",
        note: "Keep the term short and let the definition wrap. Each new term starts on its own row.",
        props: { items: [
          { term: "Bleed", value: "Extra artwork beyond the cut line that prevents a white edge after trimming." },
          { term: "Trim size", value: "The final size of the page after cutting." },
        ] },
      },
    ],
  };
  if (entry.slug === "list") return {
    measure: "li",
    geometry: "The diagram measures the first item. Rows add three spacing units above and below the text. Lines use one. A horizontal list leaves four units between items and between wrapped rows.",
    tokens: {
      "--font-body": "Sets the typeface for the items.",
      "--neutral-12": "Colors the main text on the default surface.",
      "--neutral-11": "Colors the supporting line in each workshop row.",
    },
    cases: [
      {
        title: "Workshop schedule",
        note: "Keep each workshop and its time in the same list item. The default row padding separates one workshop from the next.",
        props: { children: [
          '<div class="space-y-1"><p class="text-base font-medium">Mixing inks</p><span class="block text-sm fg-neutral-11">Friday, 10 am</span></div>',
          '<div class="space-y-1"><p class="text-base font-medium">Cutting a block</p><span class="block text-sm fg-neutral-11">Friday, 2 pm</span></div>',
          '<div class="space-y-1"><p class="text-base font-medium">Printing by hand</p><span class="block text-sm fg-neutral-11">Saturday, 10 am</span></div>',
        ] },
      },
      {
        title: "Compact supply list",
        note: "Choose lines for short items that belong together. The list keeps its semantics even without bullets.",
        props: { spacing: "lines", children: ["Tracing paper", "Soft pencil", "Ink roller", "Apron"] },
      },
      {
        title: "Wrapping row",
        note: "Narrow the window to see the topics wrap. Screen readers still encounter the items in the order you supplied.",
        props: { direction: "horizontal", spacing: "lines", children: ["Letterpress", "Screen printing", "Bookbinding", "Papermaking", "Woodcuts"] },
      },
    ],
  };
  if (entry.slug === "table") return {
    measure: "tbody td",
    panel: true,
    geometry: "The diagram measures the first body cell. Cells have two spacing units above and below the text, four on each inner side and five at the table edges. Stacked rows move that padding to the row.",
    tokens: {
      "--neutral-0": "Fills the table.",
      "--neutral-2": "Draws the lines between rows.",
      "--font-control": "Sets the typeface for column headings and sort buttons.",
      "--radius-units": "Shapes the corners of the scrollable surface.",
    },
    cases: [
      {
        title: "Invoice amounts",
        note: "Align amounts to the end so decimal points line up. On a narrow screen, scroll inside the table to see the last column.",
        props: sample("invoices"),
      },
      {
        title: "Sort by name or seats",
        note: "Press Tab to reach a heading and Enter to sort. Press Enter again to reverse the order. The Utility script sorts text and whole numbers in this table.",
        props: sample("sortable"),
        enhance: sortTable,
      },
      {
        title: "Stacked ticket queue",
        note: "Below 768 px, each subject leads its row. The ticket number, wait time and assignee wrap underneath so readers can still see every field.",
        props: sample("queue"),
      },
      {
        title: "Share of visitors",
        note: "Use bars to compare shares. The largest share fills its track, and the text gives the exact percentage of all visitors.",
        props: sample("shares"),
      },
    ],
  };
  if (entry.slug === "divider") return {
    measure: '[role="separator"]',
    geometry: "A horizontal rule spans its parent. On a labeled rule, the lines share the space around the label with a gap of four spacing units on each side. A vertical rule stretches to the height of its row.",
    tokens: {
      "--border-width": "Sets the thickness of each rule.",
      "--neutral-5": "Colors the line in either orientation.",
      "--neutral-11": "Colors the label.",
    },
    cases: [
      {
        title: "Unread messages",
        note: "Place the separator just before the first unread message. Its visible label also gives the separator an accessible name.",
        props: { label: "New messages" },
      },
      {
        title: "Between groups",
        note: "Use a plain horizontal rule when the surrounding text already explains the change from shipping to returns.",
        html: `<div class="flex flex-col gap-4 max-w-form">
  <p class="text-base">Orders ship within two days.</p>
  ${drawnWith(c.id, {})}
  <p class="text-base">Return unused items within 30 days.</p>
</div>`,
      },
      {
        title: "Inside a row",
        note: "Put a vertical divider between two short groups in a flex row. The row gives the divider its height.",
        html: `<div class="flex items-center gap-4">
  <span class="text-base">8 prints</span>
  ${drawnWith(c.id, { axis: "vertical" })}
  <span class="text-base">2 frames</span>
</div>`,
      },
    ],
  };
}
