function pane(heading, body) {
  return [`<div class="p-3 space-y-1 wrap-anywhere">
  <h3 class="text-lg font-semibold">${heading}</h3>
  <p class="text-base fg-neutral-11">${body}</p>
</div>`];
}

export function layout(c, entry, { drawnWith }) {
  if (entry.slug === "card") return {
    measure: "article", panel: true,
    geometry: "The card has six spacing units of padding on every side. One unit separates lines in the text group. Four units separate that group from an icon or additional content.",
    tokens: {
      "--neutral-0": "Fills a plain card.",
      "--neutral-11": "Colors the category and body on a plain card.",
      "--accent-1-9": "Fills an accent card.",
      "--accent-1-contrast": "Colors text on the accent fill.",
      "--radius-units": "Sets the corner scale for the card and its icon box.",
    },
    cases: [
      {
        title: "Guide summary",
        note: "Use a category to distinguish a guide from a tutorial or a case study. This summary has no link or other action.",
        props: c.examples.find(item => item.id === "guide").props,
      },
      {
        title: "Featured workshop",
        note: "Reserve the accent fill for one item. The icon is decorative, so the title still identifies the workshop on its own.",
        props: { icon: "book-open", title: "Bookbinding for beginners", body: "Make a pocket notebook in the print studio on Saturday.", tone: "accent", elevation: "flat" },
      },
      {
        title: "Expandable packing list",
        note: "Put optional details after the summary. Tab to What to bring and press Enter or Space to open or close the list.",
        props: {
          title: "Sketch walk", body: "Meet outside the library at 10 am.",
          children: [drawnWith("accordion", {
            title: "What to bring",
            children: ['<p class="text-base fg-neutral-11">Pack a pencil, a sketchbook and a folding stool.</p>'],
          })],
        },
        a2ui: false,
      },
    ],
  };

  if (entry.slug === "media-card") {
    const hills = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E";
    return {
      measure: "article", panel: true,
      geometry: "Below 448px of container width, a 16∶9 media area sits above the text. At 448px and up, the media takes a third of the row. Only the text area has padding, so the image reaches the card edge.",
      tokens: {
        "--neutral-1": "Fills the card behind the text.",
        "--accent-2-a4": "Tints the area behind the icon.",
        "--accent-2-11": "Colors the icon and category.",
        "--accent-3-9": "Fills the circle behind the author’s initials.",
        "--neutral-11": "Colors the byline.",
      },
      cases: [
        {
          title: "Article with a byline",
          note: "Pair the initials with the author’s full name. Resize the window to see the media move as the card crosses its width threshold.",
          props: { title: "Walking the north ridge", kicker: "Trail guide", icon: "mountains", initials: "AL", byline: "Alex Lee · 6 min read" },
        },
        {
          title: "Title only",
          note: "Omit the byline for an unsigned piece. When you leave out the image and icon, the card shows its default image symbol.",
          props: { title: "A field guide to the valley" },
        },
        {
          title: "Narrow illustration",
          note: "The wrapper keeps this card narrow even on a wide screen. Use HTML to describe the illustration with alt text. The component has no alt property.",
          html: `<div class="max-w-xs">
${drawnWith("media-card", { image: hills, kicker: "Sketchbook", title: "The view from camp", byline: "Sam Bell" })
    .replace("<img ", '<img alt="A yellow sun above two blue peaks" ')}
</div>`,
        },
      ],
    };
  }

  if (entry.slug === "split") return {
    measure: ".min-h-48", controls: true,
    geometry: "The start pane takes a percentage of the available width. The handle keeps its width of one and a half spacing units. The end pane gets the remaining space. Drag the handle to move the divider in the diagram.",
    tokens: {
      "--neutral-4": "Fills the resize handle.",
      "--neutral-6": "Colors the border around both panes.",
      "--border-width": "Sets the thickness of that border.",
      "--radius-units": "Sets the corner scale for the outer frame.",
    },
    cases: [
      {
        title: "Notes and preview",
        note: "Drag the divider or Tab to Resize notes and use the Left and Right arrows. Each key press moves the divider five percentage points. Resizing requires the script in Setup.",
        props: {
          id: "doc-split", label: "Resize notes",
          start: pane("Notes", "Pier 4 · Friday · 9 am"),
          end: pane("Preview", "Meet the boat at Pier 4 on Friday at 9 am. Bring a rain jacket."),
        },
        a2ui: false,
      },
      {
        title: "Side by side",
        note: "Start at 50% to compare two versions. Focus the divider and press Home or End to try the 30% and 70% limits.",
        props: {
          id: "doc-drafts", label: "Resize first draft", size: 50, min: 30, max: 70,
          start: pane("First draft", "Your seat will be held until 8 am."),
          end: pane("Revision", "Check in by 8 am to keep your seat."),
        },
        a2ui: false,
      },
      {
        title: "Narrow sidebar",
        note: "Keep the plan between 25% and 40% so the meeting notes always have more room. Try moving past either limit.",
        props: {
          id: "doc-plan", label: "Resize plan", size: 30, min: 25, max: 40,
          start: pane("Plan", "Site visit"),
          end: pane("Minutes", "Jo will book the van. Ali will send the route to the team."),
        },
        a2ui: false,
      },
    ],
  };
}
