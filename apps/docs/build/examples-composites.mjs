// The tabs contract renders the initial selection. Keep the panels in place so
// switching tabs preserves edits and only changes visibility and keyboard focus.
function ferryTabs(root) {
  const list = root.querySelector('[role="tablist"]');
  list.setAttribute("aria-label", "Harbor ferry");
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const panels = [...root.querySelectorAll('[role="tabpanel"]')];
  for (const panel of panels) {
    if (!panel.querySelector("input")) panel.tabIndex = 0;
  }
  function select(tab) {
    for (const [index, button] of tabs.entries()) {
      const active = button === tab;
      button.setAttribute("aria-selected", String(active));
      button.tabIndex = active ? 0 : -1;
      panels[index].hidden = !active;
    }
    tab.focus();
    tab.scrollIntoView({ block: "nearest", inline: "nearest" });
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener("click", () => select(tab));
    tab.addEventListener("keydown", event => {
      const rtl = getComputedStyle(list).direction === "rtl";
      let next;
      if (event.key === "Home") next = tabs[0];
      else if (event.key === "End") next = tabs.at(-1);
      else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        const step = (event.key === "ArrowRight") !== rtl ? 1 : -1;
        next = tabs[(index + step + tabs.length) % tabs.length];
      } else return;
      event.preventDefault();
      select(next);
    });
  }
}

// The controls module handles menus and checkmarks. Show which command the
// application would receive without changing files or registering shortcuts.
function previewCommand(root) {
  const bar = root.querySelector('[role="menubar"]');
  const result = document.createElement("p");
  result.setAttribute("role", "status");
  result.className = "text-sm fg-neutral-11";
  bar.after(result);
  bar.addEventListener("click", event => {
    const command = event.target.closest("[data-action]:not([aria-haspopup], [aria-checked])");
    if (command) result.textContent = "Selected " + command.dataset.action;
  });
  bar.addEventListener("change", event => {
    const item = event.target;
    if (item.hasAttribute("aria-checked")) {
      result.textContent = item.dataset.action + (item.getAttribute("aria-checked") === "true" ? " on" : " off");
    }
  });
}

const text = body => `<p class="text-base fg-neutral-11">${body}</p>`;

export function composites(c, entry, { drawnWith }) {
  if (entry.slug === "tree") {
    // Keep decorative Phosphor glyphs out of the folder and link names.
    const folder = (label, open, pages, value) => drawnWith("tree-folder", {
      label, open, value,
      items: pages.map(([title, slug, icon]) => ({ label: title, href: "c-" + slug + ".html", icon })),
    }).replaceAll('<i class="icon ph ph-', '<i aria-hidden="true" class="icon ph ph-');
    const navigation = [["Tree", "tree"], ["Tabs", "tabs"], ["Menubar", "menubar"]];
    const forms = [["Text field", "text-field"], ["Select", "select"], ["Calendar", "calendar"]];
    const actions = [["Button", "button"], ["Link", "link"], ["Toolbar", "toolbar"]];
    return {
      panel: true,
      measure: "summary",
      tokens: {
        "--neutral-1": "Fills the panel and colors the current link’s text.",
        "--neutral-12": "Colors the folder names and fills the current link.",
        "--neutral-4": "Fills a link on hover.",
        "--radius-units": "Sets the corner scale for the panel and its rows.",
      },
      geometry: "The first folder row starts with a square caret cell as tall as the row. Each list of links starts six spacing units farther in.",
      cases: [
        {
          title: "Current page",
          note: "The Navigation folder starts open so the current page is visible. Follow a link to open that component’s documentation.",
          props: {
            label: "Component references",
            children: [folder("Navigation", true, navigation, "Tree"), folder("Forms", false, forms), folder("Actions", false, actions)],
          },
        },
        {
          title: "Closed folders",
          note: "Start with the folder names when there’s no current item. Press Enter or Space on a folder, then Tab to reach its first link.",
          props: {
            label: "Browse by task",
            children: [folder("Enter data", false, forms), folder("Run actions", false, actions)],
          },
        },
        {
          title: "Icons on links",
          note: "Use icons to distinguish types of content and keep the link text visible. Both folders can stay open while you compare them.",
          props: {
            label: "Media and data",
            children: [
              folder("Media", true, [["Image", "image", "image"], ["Video", "video", "video-camera"]]),
              folder("Data", true, [["Table", "table", "table"], ["Chart", "chart", "chart-bar"]]),
            ],
          },
        },
      ],
    };
  }
  if (entry.slug === "tabs") return {
    measure: '[role="tab"]',
    enhance: ferryTabs,
    tokens: {
      "--neutral-2": "Draws the rule below the row.",
      "--neutral-8": "Draws the selected tab’s underline.",
      "--neutral-11": "Colors unselected labels.",
      "--neutral-12": "Colors the selected label and labels on hover.",
    },
    geometry: "Each tab is eight spacing units tall, with four units of padding at each end. The underline fits inside that height, so the row stays still when the selection changes.",
    cases: [
      {
        title: "Route information",
        note: "Use Left and Right to switch panels. Home and End move to the first and last tabs. Press Tab to focus the visible panel.",
        props: {
          id: "doc-ferry", tabs: ["Route", "Times", "Fares"],
          children: [text("The harbor ferry runs from North Pier to Harbor Island."), text("Boats leave every half hour from 7 am to 9 pm."), text("A return ticket costs $8. Children under five ride free.")],
        },
      },
      {
        title: "Settings in panels",
        note: "Press Tab to reach the checkbox in the selected panel. Change it, switch panels and come back. The hidden panel keeps your choice.",
        props: {
          id: "doc-alerts", tabs: ["Outbound", "Return"],
          children: ["outbound", "return"].map(leg => drawnWith("checkbox", { label: "Send " + leg + " delay alerts" })),
        },
      },
      {
        title: "Scrollable schedule",
        note: "On a narrow screen, move to the last tab with End. The row scrolls to keep the focused day in view.",
        props: {
          id: "doc-sailings", tabs: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
          children: ["7 am", "7:30 am", "8 am", "7 am", "7:30 am", "9 am"].map(time => text("First sailing from North Pier at " + time + ".")),
        },
      },
    ],
  };
  if (entry.slug === "menubar") return {
    measure: '[role="menuitem"]',
    controls: true,
    enhance: previewCommand,
    tokens: {
      "--neutral-12": "Colors the menu names and commands.",
      "--neutral-1": "Fills the menu panels.",
      "--neutral-3": "Draws the panel borders.",
      "--radius-units": "Sets the corner scale for triggers, panels and commands.",
    },
    geometry: "The first menu button has four spacing units of padding at each end. Each command has the same height as its button. An icon replaces the start padding with a square cell.",
    cases: [
      {
        title: "Editor commands",
        note: "Use Left and Right to move along the bar, then Down to open a menu. Enter shows the selected command below the bar. The example leaves your files alone.",
        props: {
          id: "doc-editor", label: "Editor",
          options: [
            { menu: "File", label: "New file", icon: "file-plus" },
            { menu: "File", label: "Open file", icon: "folder-open" },
            { menu: "Edit", label: "Undo", icon: "arrow-counter-clockwise" },
            { menu: "Edit", label: "Redo", icon: "arrow-clockwise" },
            { menu: "View", label: "Zoom in", icon: "magnifying-glass-plus" },
            { menu: "View", label: "Zoom out", icon: "magnifying-glass-minus" },
          ],
        },
      },
      {
        title: "Export submenu",
        note: "Open File and move to Export. Right opens the format choices. Left returns to Export, and Escape closes one menu at a time.",
        props: {
          id: "doc-artwork", label: "Illustration",
          options: [
            { menu: "File", label: "Save" },
            { menu: "File", label: "Export", group: true },
            { menu: "File", label: "PNG", under: "Export" },
            { menu: "File", label: "SVG", under: "Export" },
            { menu: "Edit", label: "Duplicate" },
            { menu: "Edit", label: "Paste" },
            { menu: "Arrange", label: "Bring forward" },
            { menu: "Arrange", label: "Send backward" },
          ],
        },
      },
      {
        title: "Checkboxes and radio items",
        note: "In View, press Space to change a setting and leave the menu open. The two checkboxes work independently. Only one zoom setting can be checked.",
        props: {
          id: "doc-drawing", label: "Drawing tools",
          options: [
            { menu: "View", label: "Grid", check: "checkbox", checked: true },
            { menu: "View", label: "Rulers", check: "checkbox" },
            { menu: "View", label: "Fit to window", check: "radio", group: true },
            { menu: "View", label: "Actual size", check: "radio", checked: true },
            { menu: "Insert", label: "Circle" },
            { menu: "Insert", label: "Rectangle" },
            { menu: "Arrange", label: "Group" },
            { menu: "Arrange", label: "Ungroup" },
          ],
        },
      },
    ],
  };
  if (entry.slug === "accordion") {
    const first = { title: "Where do I board?", open: true, children: [text("Board at North Pier, next to the ticket office.")] };
    const second = { title: "Can I bring a bike?", children: [text("Yes. Use the bike rack on the lower deck.")] };
    const pair = group => [first, second].map(item => drawnWith(c.id, { ...item, group })).join("\n");
    return {
      measure: "summary",
      tokens: {
        "--neutral-2": "Draws the divider below each section.",
        "--neutral-11": "Colors the caret and answer text.",
        "--accent-1-11": "Colors the title on hover.",
      },
      geometry: "Four spacing units above and below the title give the entire row a generous target. The title can wrap while the caret stays at the end.",
      cases: [
        {
          title: "Independent sections",
          note: "Open the second question to keep both answers visible. Each section keeps its own state.",
          html: pair(),
        },
        {
          title: "Single question",
          note: "Leave out open to start with only the title visible. Use Enter or Space to show and hide the answer.",
          props: second,
        },
        {
          title: "Exclusive group",
          note: "The shared name closes the first section when you open the second. You can still close both. Choose a distinct name for each group on the page.",
          html: pair("doc-ferry-questions"),
        },
      ],
    };
  }
}
