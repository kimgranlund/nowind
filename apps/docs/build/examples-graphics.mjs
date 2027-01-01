// Utility HTML runs independently of the A2UI runtime.
function copyCode(root) {
  const pre = root.querySelector("pre");
  const code = pre.querySelector("code");
  const button = root.querySelector("[data-copy]");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.className = "text-sm fg-neutral-11";
  pre.after(status);
  pre.classList.add("whitespace-pre");
  pre.tabIndex = 0;
  pre.setAttribute("role", "region");
  pre.setAttribute("aria-label", root.querySelector("figcaption span").textContent);
  button.addEventListener("click", async () => {
    if (button.hasAttribute("aria-busy")) return;
    button.setAttribute("aria-busy", "true");
    status.textContent = "";
    try {
      await navigator.clipboard.writeText(code.textContent);
      status.textContent = "Copied.";
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = "Clipboard unavailable. Copy the selected code manually.";
    } finally {
      status.className = "px-5 pb-3 text-sm fg-neutral-11";
      button.removeAttribute("aria-busy");
    }
  });
}

export function graphics(c, entry, { drawnWith }) {
  if (entry.slug === "avatar") {
    const sample = id => c.examples.find(item => item.id === id).props;
    return {
      measure: "span.rounded-full",
      geometry: "Each circle is eight spacing units across. In a group, each circle after the first overlaps the previous one by two units. The diagram measures the first circle.",
      tokens: {
        "--neutral-12": "Fills the default circle.",
        "--neutral-1": "Colors the default initials and separates overlapping circles.",
        "--neutral-4": "Fills the count at the end of a group.",
        "--neutral-11": "Colors the count.",
      },
      cases: [
        {
          title: "Initials",
          note: "Use one or two letters that people recognize. The name adds a tooltip on hover.",
          props: sample("person"),
        },
        {
          title: "Picture with initials",
          controls: true,
          note: "The initials identify the person, so the picture has empty alt text. Keep the controls script in this example to reveal the initials if the picture fails to load.",
          props: sample("picture"),
        },
        {
          title: "Group with a count",
          note: "Show three people and count the five others. Give the group one accessible name so screen readers announce the names and count together.",
          html: `<div class="flex items-center" role="img" aria-label="Ada Lovelace, Grace Hopper, Katherine Johnson and five others">
  ${drawnWith("avatar", sample("person"))}
  ${drawnWith("avatar", { initials: "GH", name: "Grace Hopper", tone: "accent-2", overlap: true })}
  ${drawnWith("avatar", { initials: "KJ", name: "Katherine Johnson", tone: "accent-3", overlap: true })}
  ${drawnWith("avatar", sample("more"))}
</div>`,
        },
      ],
    };
  }

  if (entry.slug === "icon") return {
    measure: "i",
    geometry: "The small and medium icons share a five-unit square. Half a unit of padding on each side makes the small glyph four units wide. The large icon fills a six-unit square.",
    tokens: {
      "--neutral-11": "Colors the supporting text and its icon.",
      "--neutral-12": "Colors the title and its icon.",
      "--accent-1-11": "Colors the inbox label and its icon.",
    },
    cases: [
      {
        title: "Beside a label",
        note: "Inbox already names the destination. Leave the envelope out of the accessible name by omitting the icon’s label.",
        html: `<p class="inline-flex items-center text-base fg-accent-1-11">${drawnWith("icon", { name: "envelope-simple" })}<span>Inbox</span></p>`,
      },
      {
        title: "Supporting text",
        note: "Use the small size for a timestamp. The padding shrinks the clock while keeping it centered in the same space.",
        html: `<span class="inline-flex items-center gap-1 text-sm fg-neutral-11">${drawnWith("icon", { name: "clock", size: "sm" })}<span>Updated yesterday</span></span>`,
      },
      {
        title: "Section title",
        note: "Increase the icon size to match a larger heading. The heading text still supplies the name.",
        html: `<h3 class="flex items-center text-lg font-semibold fg-neutral-12">${drawnWith("icon", { name: "folder", size: "lg" })}<span>Projects</span></h3>`,
      },
      {
        title: "Status without text",
        note: "When a lock is the only sign that a file is private, label the icon with the status. It describes the file and has no click action.",
        props: { name: "lock", label: "Private file" },
      },
    ],
  };

  if (entry.slug === "kbd") {
    const key = key => drawnWith("kbd", { key });
    return {
      measure: "kbd",
      geometry: "The first keycap is six spacing units tall and at least as wide. Longer labels expand the width while keeping one unit of padding on each side.",
      tokens: {
        "--font-mono": "Sets the typeface for the key label.",
        "--neutral-11": "Colors the label.",
        "--neutral-2": "Fills the keycap.",
        "--neutral-6": "Outlines each key.",
      },
      cases: [
        {
          title: "Single key",
          note: "Use the name printed on the key. The keycap grows to fit a longer name such as Enter.",
          props: { key: "Enter" },
        },
        {
          title: "Keys held together",
          note: "Name the modifier first and say which key to press while holding it.",
          html: `<p class="text-base max-w-text">Hold ${key("Shift")} and press ${key("Tab")} to move to the previous control.</p>`,
        },
        {
          title: "Keys in sequence",
          note: "Use “then” to show that the reader can release the first key before pressing the second.",
          html: `<p class="text-base max-w-text">In a list of choices, press ${key("Home")} to reach the first item, then ${key("Enter")} to choose it.</p>`,
        },
      ],
    };
  }

  if (entry.slug === "code-block") return {
    panel: true,
    measure: "pre",
    enhance: copyCode,
    geometry: "The code and file name start five spacing units from the edge. The code has three units above and below it. Long lines scroll inside this box.",
    tokens: {
      "--font-mono": "Sets the typeface for the file name and code.",
      "--neutral-1": "Fills the figure.",
      "--neutral-2": "Draws the line below the caption.",
      "--neutral-11": "Colors the file name and Copy icon at rest.",
    },
    cases: [
      {
        title: "Stylesheet link",
        note: "Press Enter or Space on Copy code. The Utility script confirms the copy or selects the HTML for manual copying. Tab again to focus the code and scroll with the arrow keys.",
        props: c.examples[0].props,
      },
      {
        title: "Indented CSS",
        note: "Copy the whole rule and paste it into a text editor. The line breaks and leading spaces stay in place.",
        props: { file: "theme.css", code: ":root {\n  --radius-units: 3;\n  --fluid: 0;\n}" },
      },
      {
        title: "Long command",
        note: "The Utility script adds whitespace-pre to keep the command on one line. Tab past Copy code and use the arrow keys to scroll.",
        props: { file: "build.sh", code: "npx nowind-purge nowind-ui/core.css src/ --tokens --out public/nowind.css" },
      },
    ],
  };
}
