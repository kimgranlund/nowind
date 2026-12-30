// Tag renders a label. Only the Utility example adds buttons and manages their focus.
function removeTags(root) {
  const tags = [...root.querySelectorAll("[data-tag]")];
  const restore = root.querySelector("[data-restore]");
  const message = root.querySelector("output");
  for (const [index, tag] of tags.entries()) {
    tag.querySelector("button").addEventListener("click", () => {
      tag.hidden = true;
      restore.hidden = false;
      message.textContent = tag.dataset.tag + " removed.";
      const next = tags.slice(index + 1).find(el => !el.hidden) ?? tags.findLast(el => !el.hidden);
      (next?.querySelector("button") ?? restore).focus();
    });
  }
  restore.addEventListener("click", () => {
    for (const tag of tags) tag.hidden = false;
    message.textContent = "All tags restored.";
    tags[0].querySelector("button").focus();
    restore.hidden = true;
  });
}

function toggleArchive(root) {
  const message = root.querySelector("[role=status] > span");
  const button = root.querySelector("button");
  let archived = true;
  button.addEventListener("click", () => {
    archived = !archived;
    message.textContent = archived ? "Draft archived" : "Draft restored";
    button.querySelector("span").textContent = archived ? "Undo" : "Redo";
  });
}

export function status(c, entry, { BTN_SECONDARY, drawnWith }) {
  const sample = id => structuredClone(c.examples.find(item => item.id === id).props);
  if (entry.slug === "alert") return {
    measure: "[role=status], [role=alert]",
    geometry: "The icon takes six spacing units and the gap takes three. A titled alert indents the detail by nine units so it starts under the title, even when the text wraps.",
    tokens: {
      "--info-3": "Fills the information alert.",
      "--warning-6": "Draws the warning border.",
      "--danger-11": "Colors the error icon and supporting text.",
      "--radius-units": "Sets the corner radius scale for the message box.",
    },
    cases: [
      {
        title: "Update available",
        note: "Use one sentence when the reader can keep working. The default icon and tone both indicate information.",
        props: sample("line"),
      },
      {
        title: "Trial ending",
        note: "Put the deadline in the title and the next step below it. Choose the warning icon as well as the warning tone.",
        props: sample("titled"),
      },
      {
        title: "Failed export",
        note: "A danger tone changes the colors. The message still uses role=status, so a new update can wait for a pause in speech.",
        props: { title: "Export failed", message: "The file is too large. Export fewer rows at a time.", tone: "danger", icon: "x-circle" },
      },
      {
        title: "Urgent error",
        note: "Use role=alert for a new error that needs immediate attention. This Utility example changes the role in the HTML. The preview shows the finished message.",
        html: drawnWith("alert", { title: "Connection lost", message: "Copy your draft before leaving this page. Your changes are unsaved.", tone: "danger", icon: "warning" })
          .replace('role="status"', 'role="alert"'),
      },
    ],
  };
  if (entry.slug === "badge") return {
    measure: "span.rounded-full",
    geometry: "The label has two spacing units of padding on each side. A leading icon replaces the start padding with a square as tall as the badge. The end padding grows to two and a half units.",
    tokens: {
      "--neutral-a3": "Fills the draft badge.",
      "--success-11": "Colors the check mark and the word Paid.",
      "--danger-9": "Fills the solid overdue badge.",
      "--font-mono": "Sets the label typeface.",
    },
    cases: [
      {
        title: "Draft invoice",
        note: "Use the neutral default for a routine state. The label is plain text and Tab skips it.",
        props: { label: "Draft" },
      },
      {
        title: "Payment received",
        note: "Pair a check mark with Paid so the status stays clear without the icon or its color.",
        props: sample("paid"),
      },
      {
        title: "Payment pending",
        note: "Use a clock to distinguish a payment still in progress from one that has failed.",
        props: { label: "Pending", tone: "warning", icon: "clock" },
      },
      {
        title: "Overdue invoice",
        note: "Reserve a solid fill for the state that needs attention in a list of invoices.",
        props: { label: "Overdue", tone: "danger", style: "solid" },
      },
    ],
  };
  if (entry.slug === "meter") return {
    measure: "meter",
    geometry: "The diagram measures the track. It spans the available width, two spacing units below the label and value. Only the filled portion changes length as the value changes.",
    tokens: {
      "--neutral-5": "Fills the unused part of the track.",
      "--success-9": "Fills the bar in the preferred range.",
      "--warning-9": "Fills the bar in the adjacent range.",
      "--danger-9": "Fills the bar in the range farthest from the preferred end.",
      "--neutral-11": "Colors the value beside the label.",
    },
    cases: [
      {
        title: "Storage used",
        note: "Set the maximum to the plan limit in gigabytes. With zero as the ideal, 38 GB falls between the 30 GB and 45 GB thresholds.",
        props: sample("storage"),
      },
      {
        title: "Seats nearly full",
        note: "Of 50 seats, 48 are taken. That exceeds the high mark of 45. Include the count so readers can tell how close they are to the limit.",
        props: { ...sample("full"), label: "Seats taken" },
      },
      {
        title: "High score",
        note: "For a score where higher is better, set the optimum above the high mark. A score of 92 is in the preferred range.",
        props: { ...sample("good"), text: "92 of 100" },
      },
    ],
  };
  if (entry.slug === "tag") return {
    measure: "span.rounded-full",
    geometry: "A tag is six spacing units tall. Its text has two and a half units of padding at each end. A remove button replaces the end padding with a square. For removable tags the diagram measures the whole group.",
    tokens: {
      "--neutral-2": "Fills the neutral tag.",
      "--accent-2-3": "Fills the tinted tag.",
      "--accent-3-9": "Fills the solid tag.",
      "--neutral-7": "Draws the dashed outline of a draft.",
      "--font-mono": "Sets the label typeface.",
    },
    cases: [
      {
        title: "Topic",
        note: "Use a short noun for a topic someone assigned. The label has no action and takes no keyboard focus.",
        props: sample("design"),
      },
      {
        title: "Tinted topic",
        note: "Use a tint to group related topics. Keep the category legible in the label itself.",
        props: { label: "Research", face: "tinted" },
      },
      {
        title: "Featured topic",
        note: "Use the solid face to draw attention to a featured topic. The tag still behaves like text.",
        props: { label: "Launch", face: "solid" },
      },
      {
        title: "Unsaved topic",
        note: "Use the dashed outline for a draft. Include Unsaved in the label until the change is saved.",
        props: { label: "Maps (unsaved)", face: "draft" },
      },
      {
        title: "Removable tags",
        note: "Tab to a remove button and press Enter or Space. Focus moves to a remaining tag or to Restore tags. The Utility example adds these buttons to the labels.",
        measure: "[role=group]",
        html: `<div role="group" aria-label="Topics" class="flex flex-wrap items-center gap-2">
${["Design", "Research", "Launch"].map(label => `  <span data-tag="${label}" class="inline-flex items-center w-fit h-6 ps-2.5 pe-0 rounded-full border border-neutral-6 bg-neutral-2 fg-neutral-12 text-sm font-mono font-medium shrink-0 whitespace-nowrap">
    <span>${label}</span>
    <button type="button" class="inline-flex items-center justify-center size-6 p-0 -me-px shrink-0 rounded-full state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-neutral-12" aria-label="Remove ${label}">
      <i class="icon ph-bold ph-x p-0.5" aria-hidden="true"></i>
    </button>
  </span>`).join("\n")}
  <button type="button" hidden data-restore class="${BTN_SECONDARY}"><span>Restore tags</span></button>
  <output class="sr-only"></output>
</div>`,
        enhance: removeTags,
      },
    ],
  };
  if (entry.slug === "toast") return {
    measure: "[role=status], [role=alert]",
    geometry: "The toast fits its contents. Three spacing units separate the icon, message and optional button. The row grows to fit the button or a message that wraps.",
    tokens: {
      "--neutral-12": "Fills the toast and colors the action label.",
      "--neutral-1": "Colors the message and fills the action button.",
      "--success-9": "Colors the confirmation icon.",
      "--danger-9": "Colors the error icon.",
    },
    cases: [
      {
        title: "Saved changes",
        note: "Confirm a successful save in a few words. This preview stays visible so you can inspect the message.",
        props: { message: "Changes saved" },
      },
      {
        title: "Queued export",
        note: "Say which step has finished. Here the export has joined the queue and the file is still being prepared.",
        props: { message: "Export queued", tone: "info", icon: "info" },
      },
      {
        title: "Failed upload",
        note: "The danger tone uses role=alert. Leave out the timer so readers have time to read the error.",
        props: { message: "Upload failed", tone: "danger", icon: "x-circle" },
      },
      {
        title: "Undo an archive",
        note: "Tab to Undo and press Space or Enter. The example switches between archived and restored in memory. Connect the action to your app to change a real draft.",
        props: { message: "Draft archived", actionLabel: "Undo" },
        enhance: toggleArchive,
        a2ui: false,
      },
    ],
  };
}
