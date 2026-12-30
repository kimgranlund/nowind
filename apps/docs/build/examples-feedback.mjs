// Replace the empty result in place so the measurement follows the populated view.
function showAllTrails(root) {
  const panel = root.querySelector(".border-dashed");
  panel.querySelector("button").addEventListener("click", () => {
    const heading = panel.querySelector("h3");
    heading.textContent = "All trails";
    heading.tabIndex = -1;
    const list = document.createElement("ul");
    for (const name of ["Cedar Loop", "Lake Path"]) {
      const item = document.createElement("li");
      item.textContent = name;
      list.append(item);
    }
    panel.replaceChildren(heading, list);
    heading.focus();
  });
}

export function feedback(c, entry, { drawnWith }) {
  if (entry.slug === "banner") return {
    measure: '[role="status"]',
    geometry: "Three spacing units frame the icon at the start. The message grows to fill the row, leaving four units after the link. The link can wrap to a new line.",
    tokens: {
      "--neutral-12": "Fills the banner.",
      "--neutral-1": "Colors the message, icon and link.",
      "--radius-units": "Sets the corner radius of the banner.",
    },
    cases: [
      {
        title: "Release notes",
        note: "Tab to the link and press Enter to open the Nowind changelog. Replace the address with your own release notes when you copy the banner.",
        props: { message: "Nowind has a new release.", linkLabel: "Read the release notes", href: "changelog.html" },
      },
      {
        title: "Scheduled maintenance",
        note: "Include the time zone when a notice reaches several regions. Leave out the link when the message gives everyone the details they need.",
        props: { message: "On Sunday, uploads will pause from 02:00 to 03:00 UTC.", icon: "clock" },
      },
      {
        title: "New to the site",
        note: "Narrow the window to see how the link wraps. Keep its destination clear even when it sits on a line of its own.",
        props: { message: "Start with the core stylesheet and try your first set of Nowind utilities.", icon: "book-open", linkLabel: "Open the guide", href: "guide.html" },
      },
    ],
  };

  if (entry.slug === "callout") return {
    measure: "aside",
    geometry: "The border runs along the start edge. Six spacing units surround the text and icon. The icon aligns with the first line of the title, even when the body wraps.",
    tokens: {
      "--info-2": "Fills the tip.",
      "--info-7": "Draws the line along the start edge of the tip.",
      "--info-11": "Colors the tip’s lightbulb.",
      "--neutral-11": "Colors the body in every tone.",
    },
    cases: [
      {
        title: "Tip",
        note: "Use the default info tone for a shortcut that readers can skip. Place the tip beside the step it describes.",
        props: { title: "Preview the print layout", body: "Choose Print to check page breaks. You can close the preview without printing." },
      },
      {
        title: "Success",
        note: "Describe how readers can check their work. A success callout in a guide stays on the page as a reference.",
        props: { tone: "success", icon: "check-circle", title: "Check the export", body: "The PDF is ready to share when every page fits inside the dotted line." },
      },
      {
        title: "Warning",
        note: "Name the limitation in the title and give the reader a way around it. The wording carries the warning even without color.",
        props: { tone: "warning", icon: "warning", title: "Comments can appear in print", body: "Turn off Include comments before printing a copy for a client." },
      },
      {
        title: "Danger",
        note: "Explain an irreversible step before readers reach it. Keep the confirmation itself with the action.",
        props: { tone: "danger", icon: "trash", title: "Deleting a draft is permanent", body: "Export a copy first if you need to keep the draft." },
      },
    ],
  };

  if (entry.slug === "empty-state") return {
    measure: ".border-dashed",
    geometry: "The dashed frame centers the icon, heading, description and optional button in a column. Three spacing units separate each part. The heading level follows the page outline without changing the type size.",
    tokens: {
      "--neutral-3": "Fills the circle behind the icon.",
      "--neutral-11": "Colors the icon and description.",
      "--neutral-12": "Fills the action button.",
      "--neutral-1": "Colors the action label.",
    },
    cases: [
      {
        title: "First visit",
        note: "Explain where the first item comes from. When people save trails from the map, point them there in the description.",
        props: { title: "No saved trails", body: "Select a trail on the map and choose Save to keep it here." },
      },
      {
        title: "No matches",
        note: "Press Enter or Space on Show all to see two sample trails. The Utility script moves focus to the results heading. Connect the button to your own filters in an app.",
        props: { icon: "magnifying-glass", title: "No trails match", body: "Try a longer distance or clear the filters.", actionLabel: "Show all" },
        enhance: showAllTrails,
      },
      {
        title: "Inbox cleared",
        note: "Use a short heading by itself when the task is complete and there’s nothing else to do.",
        props: { icon: "check-circle", title: "All caught up" },
      },
    ],
  };

  if (entry.slug === "loading") return {
    measure: ".gap-4",
    geometry: "Four spacing units separate the spinner from its label or the avatar placeholder from the lines. The lines take half and three quarters of the space beside the avatar.",
    tokens: {
      "--accent-1-11": "Colors the spinning icon.",
      "--neutral-11": "Colors the status text.",
      "--neutral-4": "Fills the avatar and both lines of the skeleton.",
    },
    cases: [
      {
        title: "Saving changes",
        note: "Name the task beside the spinner. This example stays in the saving state. Update the status text and remove the spinner when your app finishes.",
        props: { label: "Saving changes…" },
      },
      {
        title: "Profile placeholder",
        note: "Use the skeleton alone when the page already explains the wait. Screen readers skip these decorative shapes.",
        props: { kind: "skeleton" },
      },
      {
        title: "Team list",
        note: "Give the whole list one status message. The Utility example reserves room for two people and keeps both placeholders out of the accessibility tree.",
        measure: ".animate-pulse",
        html: `<div class="space-y-4 max-w-form">
  <p role="status" class="text-base fg-neutral-11">Loading team members…</p>
  ${drawnWith(c.id, { kind: "skeleton" })}
  ${drawnWith(c.id, { kind: "skeleton" })}
</div>`,
      },
    ],
  };
}
