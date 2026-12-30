import { render } from "../../../packages/components/lib/render.mjs";

// The browser owns popover visibility. A listbox needs a separate selection step.
function choose(root) {
  for (const button of root.querySelectorAll("[popovertarget]")) {
    const panel = button.popoverTargetElement;
    const list = panel.querySelector("[role=listbox]");
    const options = [...list.querySelectorAll("[role=option]")];
    const label = button.querySelector("span");
    const name = label.textContent;
    button.setAttribute("aria-haspopup", "listbox");
    let selected = options.find(option => option.ariaSelected === "true");
    if (selected) label.textContent = name + " · " + selected.dataset.value;
    for (const option of options) {
      option.tabIndex = -1;
      option.addEventListener("click", event => {
        event.preventDefault();
        if (selected) selected.ariaSelected = "false";
        selected = option;
        selected.ariaSelected = "true";
        label.textContent = name + " · " + selected.dataset.value;
        panel.hidePopover();
        button.focus();
      });
    }
    panel.addEventListener("toggle", () => {
      if (panel.matches(":popover-open")) (selected || options[0]).focus();
    });
    list.addEventListener("keydown", event => {
      const index = options.indexOf(event.target);
      if (index < 0) return;
      if (event.key === "Tab") {
        panel.hidePopover();
        button.focus();
        return;
      }
      if (event.key === "ArrowDown") options[Math.min(index + 1, options.length - 1)].focus();
      else if (event.key === "ArrowUp") options[Math.max(index - 1, 0)].focus();
      else if (event.key === "Home") options[0].focus();
      else if (event.key === "End") options.at(-1).focus();
      else if (event.key === " ") event.target.click();
      else return;
      event.preventDefault();
    });
  }
}

function rename(root) {
  const form = root.querySelector("form");
  const field = form.querySelector("input");
  form.addEventListener("submit", () => {
    field.defaultValue = field.value;
    root.querySelector("[command=show-modal] span").textContent = "Rename " + field.value;
  });
  root.querySelector("dialog").addEventListener("close", () => form.reset());
}

function discard(root) {
  const dialog = root.querySelector("dialog");
  dialog.querySelector("button[data-discard]").addEventListener("click", () => {
    root.querySelector("input").value = "";
    dialog.close();
  });
}

function filters(root) {
  const form = root.querySelector("form");
  const boxes = [...form.querySelectorAll("input")];
  const label = root.querySelector("[command=show-modal] span");
  let applied = boxes.map(box => box.checked);
  form.addEventListener("submit", () => {
    applied = boxes.map(box => box.checked);
    label.textContent = "Filters (" + applied.filter(Boolean).length + ")";
  });
  root.querySelector("dialog").addEventListener("close", () => {
    boxes.forEach((box, index) => box.checked = applied[index]);
  });
}

export function overlays(c, entry, { BTN, BTN_PRIMARY, BTN_SECONDARY, FIELD, drawnWith }) {
  const measure = "button";
  const tokens = {
    "--neutral-a2": "Fills the button that opens the panel.",
    "--neutral-1": "Fills the panel.",
    "--radius-units": "Sets the corner scale for the button and panel.",
  };
  if (entry.slug === "menu") {
    const sort = { ...structuredClone(c.examples[0].props), id: "doc-list-sort" };
    const view = { id: "doc-list-view", label: "View", options: [{ label: "List" }, { label: "Grid" }] };
    return {
      measure, tokens: { ...tokens, "--neutral-12": "Fills the selected option." }, enhance: choose,
      geometry: "The caret occupies a square as tall as the button. A leading icon takes the place of the start padding, and the inset around the options keeps their corners parallel to the panel.",
      cases: [
        {
          title: "Sort order",
          note: "Last edited starts selected. Move to Name with Down and press Enter to change the choice on the button.",
          props: sort,
        },
        {
          title: "No initial choice",
          note: "Omit the value when there is no preference yet. The first option takes focus without becoming selected.",
          props: view,
        },
        {
          title: "Two settings",
          note: "Give each button its own popover target. Changing the view leaves the sort order intact.",
          html: `<div class="flex flex-wrap gap-3">${render(c, sort)}${render(c, { ...view, value: "Grid" })}</div>`,
        },
      ],
    };
  }
  if (entry.slug === "dialog") return {
    measure, tokens,
    geometry: "The trigger has four spacing units at each end. Auto margins center the wider panel, with eight units of padding inside and a three-unit gap between footer buttons.",
    cases: [
      {
        title: "One close button",
        note: "Leave out actions when the only task is to read the message. Close takes focus when the dialog opens.",
        props: {
          id: "doc-transfer", label: "Review transfer", title: "Transfer complete",
          children: ['<p class="text-base fg-neutral-11">All 12 photos are in the Shared album. You can safely eject the memory card.</p>'],
        },
      },
      {
        title: "Rename a folder",
        note: "Clear the name to try the required field. Save updates the button, while Cancel or Escape restores the last saved name.",
        props: {
          id: "doc-rename", label: "Rename Photos", title: "Rename folder",
          children: [`<form method="dialog" id="doc-folder" class="flex flex-col gap-2">
  <label class="text-sm font-semibold" for="doc-folder-name">Folder name</label>
  <input class="${FIELD}" type="text" id="doc-folder-name" value="Photos" maxlength="12" required>
</form>`],
          actions: [`<button class="${BTN_PRIMARY}" type="submit" form="doc-folder"><span>Save</span></button>`],
        },
        enhance: rename,
      },
      {
        title: "Discard a draft",
        note: "Cancel takes focus first in this alert. Discard clears only the sample draft below.",
        html: `<div class="flex flex-col items-start gap-4">${drawnWith("text-field", {
          id: "doc-draft", label: "Draft", value: "Meet at noon",
        })}${render(c, {
          id: "doc-discard", label: "Discard draft…", title: "Discard draft?", alert: true,
          children: ['<p class="text-base fg-neutral-11">You can’t recover the draft after you discard it.</p>'],
          actions: [`<button type="button" data-discard class="${BTN} state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><span>Discard</span></button>`],
        })}</div>`,
        enhance: discard,
      },
    ],
  };
  if (entry.slug === "drawer") return {
    measure, tokens,
    geometry: "The optional icon replaces the start padding with a square the height of the trigger. An automatic start margin pushes the panel toward the end edge, leaving three spacing units at that edge.",
    cases: [
      {
        title: "Apply filters",
        note: "Apply updates the filter count on the button. Reset clears the draft choices, and Escape or Close restores the last applied set.",
        props: {
          id: "doc-filters", label: "Filters (0)", title: "Filters", icon: "funnel",
          children: [`<form method="dialog" class="flex flex-col gap-4">
  ${drawnWith("checkbox", { label: "Assigned to me" })}
  ${drawnWith("checkbox", { label: "Has attachments" })}
  <div class="flex justify-end gap-3">
    <button type="reset" class="${BTN_SECONDARY}"><span>Reset</span></button>
    <button type="submit" class="${BTN_PRIMARY}"><span>Apply</span></button>
  </div>
</form>`],
        },
        enhance: filters,
      },
      {
        title: "Keep settings on close",
        note: "Toggle an alert and reopen the drawer. The switches keep their state until the page reloads or you switch examples.",
        props: {
          id: "doc-alerts", label: "Email alerts", title: "Email alerts",
          children: ["Mentions", "Replies", "Weekly summary"].map(label => drawnWith("checkbox", {
            label, kind: "switch", checked: label === "Mentions",
          })),
        },
      },
      {
        title: "Two project panels",
        note: "Give the panels different names and IDs. Each Close button names its project, and Escape returns to the matching trigger.",
        html: `<div class="flex flex-wrap gap-3">${["Orchard", "River"].map(title => render(c, {
          id: "doc-project-" + title.toLowerCase(), title, label: title,
          children: [drawnWith("checkbox", { label: "Watch updates", kind: "switch" })],
        })).join("")}</div>`,
      },
    ],
  };
}
