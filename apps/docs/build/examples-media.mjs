import { render } from "../../../packages/components/lib/render.mjs";

export function media(c, entry) {
  if (entry.slug === "file-upload") return {
    panel: true,
    cases: [
      {
        title: "Several photos",
        note: "Choose more than one photo in the same dialog. A new selection replaces the previous files.",
        props: structuredClone(c.examples[0].props),
      },
      {
        title: "One PDF",
        note: "For a single receipt, leave multiple off. The picker suggests PDFs, but your app still needs to check the file.",
        props: { title: "Choose a receipt", hint: "One PDF file", accept: ".pdf,application/pdf" },
      },
      {
        title: "Any file type",
        note: "Omit the format filter when a support request can include any kind of attachment. The picker allows one file by default.",
        props: { title: "Choose a file" },
      },
    ],
    enhance: function showSelection(root) {
      const input = root.querySelector('input[type="file"]');
      const status = input.ownerDocument.createElement("output");
      status.className = "block mt-2 text-sm text-center wrap-anywhere";
      input.closest("label").after(status);
      input.addEventListener("change", () => {
        const files = Array.from(input.files, file => file.name);
        status.textContent = files.length ? files.join(", ") : "No files selected";
      });
    },
    measure: "label",
    geometry: "The dashed border surrounds the whole label. Equal padding keeps the icon and text centered as the hint wraps onto another line.",
    tokens: {
      "--neutral-6": "Colors the dashed border at rest.",
      "--neutral-8": "Colors the border on hover.",
      "--accent-1-8": "Highlights the border when the file input has focus.",
      "--neutral-11": "Colors the icon and hint.",
    },
  };

  if (entry.slug === "color-picker") return {
    cases: [
      {
        title: "Accent color",
        note: "Open the swatch and choose a color. The example listens for input events to keep the hex value in sync.",
        props: { ...c.examples[0].props, id: "doc-accent" },
      },
      {
        title: "Fill and outline",
        note: "Give each swatch its own label and ID. Changing the fill leaves the outline alone.",
        html: `<div class="flex flex-wrap gap-4">
  ${render(c, { id: "doc-fill", label: "Fill", value: "#99e2cd" })}
  ${render(c, { id: "doc-outline", label: "Outline", value: "#195544" })}
</div>`,
      },
      {
        title: "Restore a default",
        note: "Try a different calendar color, then reset the form. The browser restores the original swatch and the reset handler restores its hex value.",
        html: `<form class="flex flex-wrap items-center gap-4">
  ${render(c, { id: "doc-calendar-color", label: "Calendar color", value: "#8844c9" })}
  <button type="reset" class="inline-flex items-center justify-center h-8 px-cap rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer"><span>Reset color</span></button>
</form>`,
      },
    ],
    enhance: function showColors(root) {
      for (const input of root.querySelectorAll('input[type="color"]')) {
        const hex = input.parentElement.querySelector("[data-value]");
        input.addEventListener("input", () => { hex.textContent = input.value; });
        input.form?.addEventListener("reset", () => { hex.textContent = input.defaultValue; });
      }
    },
    measure: 'input[type="color"]',
    geometry: "The square swatch keeps its size when space is tight. The label and hex value sit one spacing unit apart, with four units between the text and the swatch.",
    tokens: {
      "--neutral-6": "Colors the swatch border.",
      "--radius-units": "Shapes the corners of the swatch.",
      "--neutral-11": "Colors the hex value.",
      "--font-mono": "Sets the typeface for the hex value.",
    },
  };
}
