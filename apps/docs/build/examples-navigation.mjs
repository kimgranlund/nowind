import { render } from "../../../packages/components/lib/render.mjs";

const links = [
  { label: "Navbar", href: "c-navbar.html" },
  { label: "Sidebar", href: "c-sidebar-nav.html" },
  { label: "Site menu", href: "c-navigation-menu.html" },
];

// Hide decorative icon-font glyphs so they do not become part of a link’s accessible name.
const hideIcons = html => html.replaceAll("<i ", '<i aria-hidden="true" ');

const current = {
  "--neutral-12": "Fills the link to the current page.",
  "--neutral-1": "Colors the current link’s text.",
  "--neutral-4": "Fills the other links on hover.",
};

export function navigation(c, entry, { BTN_PRIMARY, drawnWith }) {
  if (entry.slug === "navbar") {
    // The contract has no wordmark URL property. Keep the working home link in Utility only.
    const bar = props => hideIcons(render(c, { brand: "Docs", brandIcon: "book-open", ...props }))
      .replace('href="#"', 'href="docs-home.html"');
    const pages = { items: links, value: "Navbar" };
    return {
      measure: "header", panel: true,
      tokens: { ...current, "--accent-1-9": "Colors the icon beside the wordmark." },
      geometry: "The header has three spacing units of padding on each side. The gap between items uses the same step. A flexible spacer pushes the final action to the end.",
      cases: [
        {
          title: "Responsive links",
          note: "Narrow the bar to move the links into Menu. Press Enter on the button, Tab to the first link and Escape to close the panel.",
          html: bar({ id: "doc-bar-links", ...pages }),
        },
        {
          title: "One action",
          note: "Keep Guide visible at every width. Leaving out the list of pages also removes the menu button.",
          html: bar({
            id: "doc-bar-guide",
            children: [`<a class="${BTN_PRIMARY} no-underline" href="guide.html"><span>Guide</span></a>`],
          }),
        },
        {
          title: "Shared with a sidebar",
          note: "Use the same links in both places. At the large container breakpoint the sidebar appears and the Menu button disappears.",
          html: `<div class="@container">
  ${bar({ id: "doc-bar-sidebar", ...pages, links: "menu" })}
  <div class="flex">
    ${drawnWith("sidebar-nav", { ...pages, label: "Navigation", frame: "rail", collapse: true })}
    <div class="grow p-4 bg-neutral-1 space-y-1">
      <h3 class="text-lg font-semibold">Navbar</h3>
      <p class="text-base fg-neutral-11">Keep the main links within reach as the bar changes width.</p>
    </div>
  </div>
</div>`,
        },
      ],
    };
  }
  if (entry.slug === "sidebar-nav") return {
    measure: "a[aria-current=page]", panel: true,
    tokens: { ...current, "--neutral-11": "Colors the group heading.", "--accent-1-9": "Fills the count marker." },
    geometry: "Each link is at least eight spacing units tall. An icon takes the place of the start padding. A count leaves one unit at the end, and a long label can wrap onto another line.",
    cases: [
      {
        title: "Current page",
        note: "Mark the current link with aria-current and hide the decorative icons from screen readers. Tab moves through every link, including the highlighted one.",
        html: hideIcons(render(c, {
          label: "Navigation", value: "Sidebar",
          items: links.map((item, i) => ({ ...item, icon: ["browser", "sidebar-simple", "compass"][i] })),
        })),
      },
      {
        title: "Example counts",
        note: "These sample counts show saved examples. Set value to the link label alone so the current page stays marked when the number changes.",
        props: {
          label: "Saved examples", value: "Sidebar",
          items: links.map((item, i) => ({ ...item, count: [2, 1, 3][i] })),
        },
      },
      {
        title: "Text in a rail",
        note: "Use the rail frame along the edge of a layout. It fills the available width and draws a line at the end. Try the longer labels in a narrow column.",
        props: {
          label: "Components", value: "Sidebar navigation", frame: "rail",
          items: [links[0], { ...links[1], label: "Sidebar navigation" }, { ...links[2], label: "Navigation menu" }],
        },
      },
    ],
  };
  if (entry.slug === "navigation-menu") {
    const components = [
      { label: "Navigation" },
      ...links.map(item => ({ ...item, under: "Navigation" })),
    ];
    return {
      measure: "button",
      tokens: { ...current, "--neutral-11": "Colors the caret.", "--neutral-3": "Draws the edge of each open panel." },
      geometry: "The buttons and direct links are eight spacing units tall. The caret occupies a square at the end of a button. Direct links have four units of padding at both ends.",
      cases: [
        {
          title: "Links with descriptions",
          note: "Press Enter or Space on Overlays, then Tab through its links. Escape closes the panel. Site menu and Guide go directly to their pages.",
          props: {
            id: "doc-menu-overlays", label: "Component guides", value: "Site menu",
            items: [
              { label: "Overlays" },
              { label: "Dialog", href: "c-dialog.html", under: "Overlays", detail: "Ask for a decision before continuing." },
              { label: "Drawer", href: "c-drawer.html", under: "Overlays", detail: "Keep supporting tools beside the page." },
              { label: "Tooltip", href: "c-tooltip.html", under: "Overlays", detail: "Explain a control on hover or focus." },
              links[2], { label: "Guide", href: "guide.html" },
            ],
          },
        },
        {
          title: "Two panels",
          note: "Open Navigation to find the current page, then open Actions. The browser closes the first panel when the second opens.",
          props: {
            id: "doc-menu-sections", label: "Component groups", value: "Site menu",
            items: [
              ...components, { label: "Actions" },
              { label: "Button", href: "c-button.html", under: "Actions" },
              { label: "Link", href: "c-link.html", under: "Actions" },
              { label: "Toolbar", href: "c-toolbar.html", under: "Actions" },
            ],
          },
        },
        {
          title: "Direct links",
          note: "For a short list, give each page its own link. The row wraps when space runs out and Tab follows the same order.",
          props: { id: "doc-menu-links", label: "Navigation components", value: "Site menu", items: links },
          measure: "a[aria-current=page]",
        },
      ],
    };
  }
}
