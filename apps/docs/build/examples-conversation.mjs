// The copied agent examples work without a page-wide controls() script.
// Include grouped version buttons, but leave model options to the listbox.
export function agentToolbar(bar) {
  const tools = [...bar.querySelectorAll(":scope > button, :scope > [role=group] > button")];
  function sync(current) {
    const enabled = tools.filter(button => !button.disabled && !button.hidden &&
      (button.parentElement === bar || !button.parentElement.hidden));
    const active = enabled.includes(current) ? current : enabled.find(button => button.tabIndex === 0) ?? enabled[0];
    for (const button of tools) button.tabIndex = button === active ? 0 : -1;
    return enabled;
  }
  sync();
  bar.addEventListener("focusin", event => sync(event.target));
  // Send replaces Dictate as the draft changes. At either end of the version list one arrow is disabled.
  new MutationObserver(() => sync()).observe(bar, { subtree: true, attributes: true, attributeFilter: ["hidden", "disabled"] });
  bar.addEventListener("keydown", event => {
    if (!tools.includes(event.target) || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const buttons = sync(event.target);
    const step = (event.key === "ArrowRight") !== (getComputedStyle(bar).direction === "rtl") ? 1 : -1;
    const next = (buttons.indexOf(event.target) + step + buttons.length) % buttons.length;
    buttons[event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 : next]?.focus();
  });
}

// Serialize the handlers into the live picker and each standalone Utility example.
export function agentExample(...handlers) {
  return `root => {
  ${handlers.map(handler => `(${handler})(root);`).join("\n  ")}
  root.querySelectorAll("[role=toolbar]").forEach(${agentToolbar});
}`;
}

// These handlers run in the live example and in the copied Utility snippet.
function compose(root) {
  const form = root.querySelector("form");
  const text = form.querySelector("textarea");
  const send = form.querySelector("[data-when=text]");
  const dictate = form.querySelector("[data-when=empty]");
  const status = root.ownerDocument.createElement("output");
  status.className = "block mt-2 text-sm wrap-anywhere";
  form.after(status);
  dictate.disabled = true;
  const file = root.ownerDocument.createElement("input");
  file.type = "file";
  form.querySelector('[aria-label="Attach"]').addEventListener("click", () => file.click());
  file.addEventListener("change", () => {
    status.textContent = file.files.length ? "Selected " + file.files[0].name + " locally." : "";
  });

  function sync() {
    send.hidden = !text.value.trim();
    dictate.hidden = !send.hidden;
  }
  text.addEventListener("input", sync);
  text.addEventListener("keydown", event => {
    if (event.key !== "Enter" || event.shiftKey || event.isComposing || !text.value.trim()) return;
    event.preventDefault();
    form.requestSubmit(send);
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (!text.value.trim()) return;
    text.value = file.value = "";
    form.querySelector('[aria-label="Message context"]')?.remove();
    sync();
    text.focus();
    status.textContent = "Draft cleared. Nothing was sent.";
  });
  sync();

  const context = form.querySelector("[data-context]");
  if (!context) return;
  const sources = [...form.querySelectorAll("[role=switch]")];
  for (const source of sources) {
    source.addEventListener("keydown", event => {
      if (event.key !== "Enter") return;
      event.preventDefault();
      if (!event.repeat) source.click();
    });
    source.addEventListener("change", () => {
      const count = sources.filter(s => s.checked).length;
      context.querySelector("[data-context-count]").textContent = count;
      context.setAttribute("aria-label", "Context: " + count + " of " + sources.length + " sources on");
    });
  }
}

// Use the same keyboard path in Composer and the two Agent session patterns.
export function modelPicker(root) {
  const trigger = root.querySelector("[aria-haspopup=listbox]");
  if (!trigger) return;
  const options = [...root.querySelectorAll("[role=option]")];
  const menu = options[0].closest("[popover]");
  const focusSelected = () => menu.querySelector("[aria-selected=true]").focus();
  menu.addEventListener("toggle", () => {
    if (menu.matches(":popover-open")) focusSelected();
  });
  trigger.addEventListener("keydown", event => {
    if (event.key !== "Tab" || !menu.matches(":popover-open")) return;
    if (event.shiftKey) return menu.hidePopover();
    event.preventDefault();
    focusSelected();
  });
  menu.addEventListener("keydown", event => {
    if (event.key !== "Escape" && event.key !== "Tab") return;
    // Resume native Tab traversal from the toolbar, even inside a floating chat.
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
    }
    menu.hidePopover();
    trigger.focus();
  });
  options.forEach((option, i) => {
    option.addEventListener("keydown", event => {
      const next = { ArrowUp: i - 1, ArrowDown: i + 1, Home: 0, End: options.length - 1 }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      event.stopPropagation();
      options[(next + options.length) % options.length].focus();
    });
    option.addEventListener("click", () => {
      for (const item of options) {
        item.setAttribute("aria-selected", String(item === option));
        item.querySelector("[data-check]").classList.toggle("invisible", item !== option);
      }
      trigger.querySelector("[data-chosen]").textContent = option.dataset.value;
      menu.hidePopover();
      trigger.focus();
    });
  });
}

function removeAttachment(root) {
  const card = root.querySelector("[role=group]");
  const remove = card.querySelector("[data-action=remove]");
  const status = root.ownerDocument.createElement("output");
  status.className = "text-sm wrap-anywhere";
  status.tabIndex = -1;
  card.after(status);
  remove.addEventListener("click", () => {
    card.hidden = true;
    status.textContent = "Removed " + card.getAttribute("aria-label") + " from the draft.";
    status.focus();
  });
}

function previewPrompt(root) {
  const group = root.querySelector("[role=group]");
  const status = root.ownerDocument.createElement("output");
  status.className = "block mt-2 text-sm wrap-anywhere";
  group.after(status);
  for (const button of group.querySelectorAll("button")) {
    button.addEventListener("click", () => { status.textContent = button.dataset.value; });
  }
}

function previewChat(root) {
  const list = root.querySelector("nav");
  const links = list.querySelectorAll("a");
  const status = root.ownerDocument.createElement("output");
  status.className = "block mt-2 text-sm wrap-anywhere";
  list.after(status);
  for (const link of links) {
    link.addEventListener("click", event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      for (const row of links) row.setAttribute("aria-current", row === link ? "page" : "false");
      link.querySelector("[aria-label]")?.remove();
      link.classList.replace("pe-1", "pe-cap");
      status.textContent = "Selected “" + link.dataset.value + "”.";
    });
  }
}

export function conversation(c, entry, { composer, drawnWith }) {
  if (entry.slug === "composer") return {
    measure: "form",
    geometry: "The text starts four spacing units inside the form. The actions sit two units from each edge so the round buttons fit inside the corners. The row wraps when it runs out of space.",
    tokens: {
      "--neutral-a2": "Fills the boxed and flush message fields.",
      "--neutral-7": "Colors the border on hover.",
      "--accent-1-8": "Highlights the border when focus moves inside the form.",
      "--neutral-12": "Fills the Send button.",
    },
    enhance: agentExample(compose, modelPicker),
    cases: [
      {
        title: "New message",
        note: "Tab enters the actions once. Use Left and Right to move between them. Type to reveal Send. With the Utility script, Enter runs Send and clears the draft locally. Shift+Enter adds a line. Attach shows a local filename and Dictate is disabled.",
        props: { id: "doc-message", placeholder: "Ask about the release" },
      },
      {
        title: "Draft with a file",
        note: "Use a chip for a file that belongs to one message. Send clears the sample file and draft together without uploading anything.",
        props: { id: "doc-draft", chips: ["changes.md"], value: "Which changes affect the toolbar?" },
      },
      {
        title: "Panel footer",
        note: "Use the flush frame inside a panel that already has a border. A single rule separates the draft from the conversation above it.",
        props: { id: "doc-panel-reply", frame: "flush", placeholder: "Reply to this thread" },
      },
      {
        title: "Persistent sources",
        note: "Open Context and toggle a switch with Space. Send clears the draft but keeps your choices. Open the model list to focus the current choice. Use the arrow keys and Enter to choose a model, or Escape to cancel. Tab leaves the list.",
        html: composer({ ident: "doc-sources", script: false }),
      },
    ],
  };

  if (entry.slug === "attachment") return {
    measure: "[role=group]",
    geometry: "The file icon and Remove button each occupy a square eight spacing units wide. The filename shortens first so the size or upload status stays visible.",
    tokens: {
      "--neutral-6": "Outlines a ready or uploading file.",
      "--accent-1-3": "Fills the tile behind the upload spinner.",
      "--danger-7": "Outlines a failed upload.",
      "--danger-11": "Colors the warning icon and failure message.",
    },
    cases: [
      {
        title: "File in a draft",
        note: "Tab to Remove and press Space or Enter to discard the example file. The button’s accessible name includes the filename.",
        props: { name: "Budget.pdf", meta: "1.2 MB", icon: "file-pdf", removable: true },
        enhance: removeAttachment,
      },
      {
        title: "Uploading",
        note: "Pair the spinner with a text status. This example stays in the uploading state. In your app, update the state when the transfer finishes.",
        props: { name: "Survey.csv", state: "uploading" },
      },
      {
        title: "Failed upload",
        note: "Keep the filename beside the error so the writer knows which file to replace. Remove dismisses the failed attachment from this draft.",
        props: { name: "Interview.mov", state: "failed", removable: true },
        enhance: removeAttachment,
      },
      {
        title: "Sent file",
        note: "Omit Remove once the message is part of the conversation. This example identifies the file without offering a download.",
        props: { name: "Minutes.txt", meta: "12 KB", icon: "file-text" },
      },
    ],
  };

  if (entry.slug === "suggestions") return {
    measure: "button",
    geometry: "Each prompt has four spacing units of padding at both ends. A two-unit gap separates neighboring buttons. The group wraps onto another line before a single long prompt shortens.",
    tokens: {
      "--neutral-6": "Draws the outline around each prompt.",
      "--neutral-12": "Colors the prompt text.",
      "--font-control": "Sets the typeface for the button labels.",
      "--radius-units": "Sets the corner radius of the buttons.",
    },
    cases: [
      {
        title: "Follow-up questions",
        note: "Tab between the questions and press Enter or Space. The preview shows the exact text your app would receive.",
        props: { label: "Ask about the release", items: ["What changed?", "Who’s affected?", "How do I upgrade?"] },
        enhance: previewPrompt,
      },
      {
        title: "Conversation starters",
        note: "Offer a few starting points when the message field is empty. Choose one to preview the prompt without contacting an agent.",
        props: { label: "Start a conversation", items: ["Plan a trip", "Draft an email", "Explain some code", "Quiz me"] },
        enhance: previewPrompt,
      },
      {
        title: "Editable prompt",
        note: "Choose a starter to fill the draft and move focus there. Edit it or choose another to replace the draft. Nothing is sent.",
        html: `<div class="flex flex-col gap-4">
  ${drawnWith("suggestions", { label: "Start a review", items: ["Find errors", "Shorten the title"] })}
  ${drawnWith("textarea", { id: "doc-suggested-draft", rows: 2, label: "Draft question" })}
</div>`,
        enhance: function fillDraft(root) {
          const draft = root.querySelector("textarea");
          for (const button of root.querySelectorAll("button")) {
            button.addEventListener("click", () => {
              draft.value = button.dataset.value;
              draft.focus();
              draft.setSelectionRange(draft.value.length, draft.value.length);
            });
          }
        },
      },
    ],
  };

  if (entry.slug === "chat-list") return {
    panel: true,
    measure: "nav a",
    geometry: "The title and preview each fit one line. An unread count takes a square six spacing units wide. The row reduces its end padding from four units to one when the count is present.",
    tokens: {
      "--neutral-1": "Fills the conversation list.",
      "--neutral-5": "Highlights the open conversation.",
      "--neutral-11": "Colors previews and times.",
      "--accent-1-9": "Fills the unread count.",
    },
    enhance: previewChat,
    cases: [
      {
        title: "Unread replies",
        note: "Tab to the first conversation and press Enter. The current marker moves there and the unread count clears. The preview stays on this page.",
        props: {
          label: "Recent chats", value: "Sharing files",
          items: [
            { label: "Follow-up questions", href: "c-suggestions.html", preview: "Try two or three short prompts.", time: "10:42", count: 2 },
            { label: "Sharing files", href: "c-attachment.html", preview: "Show the filename and size together.", time: "09:15" },
            { label: "Sending a message", href: "c-composer.html", preview: "Shift+Enter starts another line.", time: "Yesterday" },
          ],
        },
      },
      {
        title: "Reply in progress",
        note: "Replace the time with Working while a reply is pending. The status here is a snapshot. Selecting a chat only changes the highlighted row.",
        props: {
          label: "Agent activity", value: "Research steps",
          items: [
            { label: "Research steps", href: "c-trace.html", preview: "Which sources did you check?", time: "Working" },
            { label: "Opening a file", href: "c-tool-call.html", preview: "The file contains six tables.", time: "Monday" },
          ],
        },
      },
      {
        title: "Compact sidebar",
        note: "Use the flush frame when the sidebar provides the outer edges. Omit previews to fit more titles. No row is current until you select one.",
        props: {
          label: "Button questions", frame: "flush",
          items: [
            { label: "When to group actions", href: "c-button-group.html" },
            { label: "Naming an icon button", href: "c-icon-button.html" },
            { label: "Choosing a primary action", href: "c-button.html" },
          ],
        },
      },
    ],
  };
}
