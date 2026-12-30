// The inline mark and the list row link to the same page, even when a claim repeats.
const guide = { title: "Container queries", site: "MDN", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Containment/Container_queries" };
const support = { title: "Browser support", site: "Can I use", url: "https://caniuse.com/css-container-queries" };
const citation = ({ title, site, url }, index) => ({ index, label: title + ", " + site, url });

// These sample answers stay in the example. Only Copy writes outside it.
function responseActions(root) {
  const toolbar = root.querySelector("[role=toolbar]");
  const ratings = toolbar.querySelectorAll("button[aria-pressed]");
  const older = toolbar.querySelector('[data-action="older"]');
  const newer = toolbar.querySelector('[data-action="newer"]');
  const counter = older?.nextElementSibling;
  const answer = document.createElement("p");
  answer.className = "text-base mb-4";
  const status = document.createElement("p");
  status.className = "text-sm fg-neutral-11";
  status.setAttribute("role", "status");
  root.prepend(answer);
  root.append(status);

  const drafts = [
    "The library opens at nine on weekdays.",
    "On weekdays, the library opens at 9 am.",
    "You can visit the library from 9 am Monday through Friday.",
  ];
  let index = counter ? parseInt(counter.textContent, 10) - 1 : 0;
  const votes = [];
  votes[index] = toolbar.querySelector('[aria-pressed="true"]')?.dataset.value;
  function show() {
    answer.textContent = drafts[index];
    for (const button of ratings) button.setAttribute("aria-pressed", String(votes[index] === button.dataset.value));
    if (counter) {
      counter.textContent = (index + 1) + " / " + drafts.length;
      older.disabled = index === 0;
      newer.disabled = index === drafts.length - 1;
    }
  }
  show();

  // Keep the optional document-level controls helper from handling these keys and toggles twice.
  toolbar.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const buttons = [...toolbar.querySelectorAll("button:enabled")];
    const step = (event.key === "ArrowRight") !== (getComputedStyle(toolbar).direction === "rtl") ? 1 : -1;
    const next = (buttons.indexOf(event.target) + step + buttons.length) % buttons.length;
    buttons[event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : next].focus();
  });

  toolbar.addEventListener("click", async event => {
    const button = event.target.closest("button");
    if (!button || button.disabled) return;
    const { action, value } = button.dataset;
    if (value) {
      event.stopPropagation();
      votes[index] = votes[index] === value ? null : value;
      show();
      status.textContent = votes[index] ? "Rated " + button.getAttribute("aria-label") + "." : "Rating cleared.";
    } else if (action === "copy") {
      try {
        await navigator.clipboard.writeText(answer.textContent);
        status.textContent = "Answer copied.";
      } catch {
        status.textContent = "Clipboard unavailable. Select the answer above and copy it manually.";
      }
    } else {
      const step = action === "older" ? -1 : 1;
      index = (index + step + drafts.length) % drafts.length;
      if (!counter) votes[index] = null;
      show();
      if (button.disabled) (button === older ? newer : older).focus();
      status.textContent = (counter ? "Version " + counter.textContent : "Sample answer") + ". " + answer.textContent;
    }
  });
}

export function evidence(c, entry, { drawnWith }) {
  if (entry.slug === "citation") {
    const mark = (source, index) => drawnWith(c.id, citation(source, index));
    const cited = (text, items) => `<div class="max-w-text space-y-4">
  <p class="text-base">${text}</p>
  ${drawnWith("sources", { items })}
</div>`;
    return {
      measure: "a",
      geometry: "The mark sits at the top of the text. Its minimum width matches its height. A longer number widens the mark and keeps one spacing unit of padding at each end.",
      tokens: {
        "--neutral-a3": "Fills the citation mark.",
        "--neutral-11": "Colors the number.",
        "--neutral-12": "Colors the number on hover.",
      },
      cases: [
        {
          title: "Two sources",
          note: "Tab through the numbers, then through the list. Press Enter on either link for a source to open the same page.",
          html: cited(`Container queries let a card adapt to the width of its container${mark(guide, 1)}. Check support in your target browsers${mark(support, 2)}.`, [guide, support]),
        },
        {
          title: "Repeated source",
          note: "Use the same number wherever the answer cites the same page. Include that page only once in the list.",
          html: cited(`Give the parent a container type${mark(guide, 1)}. Then use an @container rule to change the layout inside it${mark(guide, 1)}.`, [guide]),
        },
        {
          title: "Two-digit number",
          note: "Place this mark after a claim that cites the twelfth source. The accessible name includes both the number and the page title.",
          props: citation(guide, 12),
        },
      ],
    };
  }
  if (entry.slug === "sources") return {
    measure: "li a",
    geometry: "Each link fills a row. The number sits in a square at the start. The site name keeps its width while the title shortens to fit.",
    tokens: {
      "--neutral-3": "Fills the circle around each number.",
      "--neutral-11": "Colors the number and the site name.",
      "--neutral-12": "Colors the page title.",
    },
    cases: [
      {
        title: "Different sites",
        note: "Keep the links in citation order. Tab reaches each row and Enter opens its page.",
        props: { items: [guide, support] },
      },
      {
        title: "One source",
        note: "List the source once even if several sentences refer to it. Give the list a name that identifies the answer it supports.",
        props: { label: "Source for browser support", items: [support] },
      },
      {
        title: "One site",
        note: "Name the shared site in the list label. Leave the site off each row to give the titles more room.",
        props: { label: "CSS guides on MDN", items: [
          { title: guide.title, url: guide.url },
          { title: "Media queries", url: "https://developer.mozilla.org/en-US/docs/Web/CSS/Guides/Media_queries/Using" },
        ] },
      },
    ],
  };
  if (entry.slug === "response-actions") return {
    measure: "[role=toolbar]",
    geometry: "Each button has a square hit area. Its icon sits in the center. The toolbar wraps between buttons and keeps the version number with both arrows.",
    tokens: {
      "--neutral-11": "Colors idle icons and supporting text.",
      "--neutral-12": "Fills the selected rating and colors idle icons on hover.",
      "--neutral-1": "Colors the selected rating’s icon.",
    },
    enhance: responseActions,
    cases: [
      {
        title: "One answer",
        note: "Use Tab or the arrow keys to reach Copy. Press Enter to copy the visible answer. Retry cycles through sample answers locally.",
        props: { meta: "Sample answer" },
      },
      {
        title: "Rated helpful",
        note: "Press Space on Helpful to clear the rating, or choose Not helpful to change it. Ratings stay in this preview.",
        props: { rating: "up" },
      },
      {
        title: "Compare versions",
        note: "Rate a version, switch to the next one and go back. Each sample keeps its own rating. Retry cycles through the same three versions.",
        props: { version: "2 / 3" },
      },
    ],
  };
}
