// The contract renders the initial error. The copied example handles subsequent edits in place.
function checkField(root) {
  const input = root.querySelector("input");
  const box = input.parentElement;
  const warning = box.querySelector(".ph-warning-circle");
  const message = root.querySelector("span");
  message.setAttribute("aria-live", "polite");
  function check() {
    if (input.autocomplete === "new-password") {
      input.setCustomValidity(input.value.length < 12 ? message.textContent : "");
    }
    const valid = input.validity.valid;
    if (valid) {
      input.removeAttribute("aria-invalid");
      input.removeAttribute("aria-describedby");
    } else {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", message.id);
    }
    message.hidden = valid;
    if (warning) {
      warning.hidden = valid;
      box.classList.toggle("pe-0", !valid);
      box.classList.toggle("pe-cap", valid);
    }
  }
  input.addEventListener("input", event => {
    if (!event.isComposing) check();
  });
  input.addEventListener("compositionend", check);
  check();
}

export function fields(c, entry) {
  const sample = id => structuredClone(c.examples.find(item => item.id === id).props);
  const measure = "div.items-center";
  const tokens = {
    "--neutral-a2": "Fills the editable field.",
    "--accent-1-8": "Colors the border when focus moves inside the field.",
    "--danger-7": "Colors the border when the value is invalid.",
    "--field-font": "Sets the typeface for the value and placeholder.",
  };
  if (entry.slug === "text-field") return {
    measure, tokens,
    geometry: "Each text edge gets a third of the field height plus a third of its curve-adjusted corner radius. An icon replaces that padding with a square as tall as the field, so the text starts at the far edge of a leading icon’s cell.",
    cases: [
      {
        title: "Profile name",
        note: "Use a hint to explain who will see the name. Unlike the placeholder, the hint stays visible while you type.",
        props: { ...sample("name"), id: "doc-profile-name", autocomplete: "name" },
      },
      {
        title: "Plain label",
        note: "Skip the icon when the label tells the whole story. A longer title can use the extra space.",
        props: { id: "doc-project-name", label: "Project name", value: "Neighborhood map" },
      },
      {
        title: "Email error",
        note: "Complete the address or clear the optional field. This example uses the browser’s email check to remove the error and warning icon.",
        props: { ...sample("error"), id: "doc-backup-email", label: "Backup email (optional)" },
        enhance: checkField,
      },
      {
        title: "Read-only account ID",
        note: "Use the native readonly attribute when someone needs to copy a value. Tab still reaches the field.",
        html: `<div class="flex flex-col gap-2">
  <label for="doc-account-id" class="text-sm font-semibold">Account ID</label>
  <div class="flex items-center gap-1 h-8 ps-cap pe-0 rounded-sm border border-neutral-5 focus-within:border-accent-1-8 bg-transparent text-base cursor-text transition">
    <input id="doc-account-id" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-11 tabular-nums" value="AC-20481" readonly>
    <i class="icon ph ph-lock-simple fg-neutral-8 size-8 p-1.5 -me-px -ms-1" aria-hidden="true"></i>
  </div>
</div>`,
      },
      {
        title: "Disabled seat",
        note: "Use the native disabled attribute for an unavailable choice. The browser skips the input when tabbing and leaves it out of form submissions.",
        html: `<div class="flex flex-col gap-2">
  <label for="doc-seat-number" class="text-sm font-semibold fg-neutral-11">Seat number</label>
  <div class="flex items-center h-8 px-cap rounded-sm border border-transparent bg-neutral-3 text-base cursor-not-allowed opacity-50">
    <input id="doc-seat-number" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" disabled aria-describedby="doc-seat-number-help">
  </div>
  <span id="doc-seat-number-help" class="text-sm fg-neutral-11">Seat selection opens at check-in.</span>
</div>`,
      },
    ],
  };
  if (entry.slug === "password-field") return {
    measure, controls: true,
    tokens,
    geometry: "The lock fills a square at the start of the field. The smaller Show password button has one spacing unit on each side, leaving the rest of the row for the input.",
    cases: [
      {
        title: "Sign in",
        note: "Enter sample text and press Tab to reach Show password. Press Space or Enter to reveal the text and again to hide it.",
        props: { ...sample("current"), id: "doc-current-password" },
      },
      {
        title: "Create a password",
        note: "Give the length rule before someone types. The new-password autocomplete value lets password managers suggest a password.",
        props: { ...sample("new"), id: "doc-new-password" },
      },
      {
        title: "Too short",
        note: "Extend the sample to 12 characters to clear the message. The example adds this length check in JavaScript and keeps the Show password button available.",
        props: { ...sample("error"), id: "doc-short-password" },
        enhance: checkField,
      },
    ],
  };
}
