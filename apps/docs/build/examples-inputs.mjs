import { parts, render } from "../../../packages/components/lib/render.mjs";

function codeEntry(root) {
  const cells = [...root.querySelectorAll("input")];
  const error = root.querySelector(".fg-danger-11");
  let saved = cells.map(field => field.value);
  const digits = text => text.normalize("NFKC").replace(/\D/g, "");
  const focus = cell => { cell.focus(); cell.select(); };

  cells.forEach((cell, i) => {
    function fill(text) {
      const value = digits(text).slice(0, cells.length - i);
      if (text && !value) {
        cell.value = saved[i];
        cell.select();
        return;
      }
      cell.value = "";
      for (let j = 0; j < value.length; j++) cells[i + j].value = value[j];
      if (error && !error.hidden && cells.some((field, n) => field.value !== saved[n])) {
        error.hidden = true;
        cells[0].removeAttribute("aria-describedby");
        cells.forEach(field => field.removeAttribute("aria-invalid"));
      }
      saved = cells.map(field => field.value);
      if (value) focus(cells[Math.min(i + value.length, cells.length - 1)]);
    }

    cell.addEventListener("paste", event => {
      const text = event.clipboardData?.getData("text/plain");
      if (!text) return;
      event.preventDefault();
      fill(text);
    });
    cell.addEventListener("compositionend", event => {
      if (event.data) fill(event.data);
    });
    cell.addEventListener("input", event => {
      if (event.isComposing || event.inputType === "insertCompositionText") return;
      fill(event.data ?? cell.value);
    });
    cell.addEventListener("keydown", event => {
      if (event.isComposing || event.keyCode === 229) return;
      const back = event.key === "ArrowLeft" || (event.key === "Backspace" && !cell.value);
      const next = back ? cells[i - 1] : event.key === "ArrowRight" ? cells[i + 1] : null;
      if (next) {
        event.preventDefault();
        focus(next);
      }
    });
  });
}

function editTags(root) {
  const input = root.querySelector("input");
  const box = input.parentElement;
  const sample = box.querySelector("[data-remove]")?.parentElement ?? root.querySelector("template").content.firstElementChild;
  const buttons = () => [...box.querySelectorAll("[data-remove]")];
  box.classList.add("overflow-x-auto", "scrollbar-none", "whitespace-nowrap");
  input.classList.replace("min-w-0", "min-w-16");

  box.addEventListener("click", event => {
    const remove = event.target.closest("[data-remove]");
    if (remove) remove.parentElement.remove();
    if (event.target !== input) input.focus();
  });
  input.addEventListener("keydown", event => {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Backspace" && !input.value) {
      event.preventDefault();
      buttons().at(-1)?.parentElement.remove();
    }
    if (event.key !== "Enter") return;
    event.preventDefault();
    const tag = input.value.trim();
    if (!tag || buttons().some(button => button.dataset.remove === tag)) return;
    const chip = sample.cloneNode(true);
    const button = chip.querySelector("button");
    chip.querySelector("span").textContent = tag;
    button.dataset.remove = tag;
    button.setAttribute("aria-label", "Remove " + tag);
    input.before(chip);
    input.value = "";
    input.scrollIntoView({ block: "nearest", inline: "nearest" });
  });
}

export function inputs(c, entry) {
  if (entry.slug === "otp") return {
    cases: [
      {
        title: "Enter six digits",
        note: "Type a digit to advance, or paste a code such as 482 913 into the first cell. The script skips spaces.",
        props: { ...structuredClone(c.examples[0].props), id: "doc-otp" },
      },
      {
        title: "Finish a partial code",
        note: "Start in the fourth cell to finish the code. Use the arrow keys to revisit a digit and type over it.",
        props: { id: "doc-otp", label: "Email verification code", value: "482" },
      },
      {
        title: "Correct a rejected code",
        note: "The first cell describes the error. Changing a digit clears the message and leaves the other digits in place.",
        props: { ...structuredClone(c.examples[1].props), id: "doc-otp", error: "That code didn’t match. Check the digits in your latest email." },
      },
    ],
    measure: "input",
    geometry: "Six equal columns leave two spacing units between cells. Each square centers its digit with no inner padding.",
    tokens: {
      "--neutral-a2": "Fills each cell.",
      "--font-mono": "Sets the typeface for the digits.",
      "--accent-1-8": "Colors the border on keyboard focus.",
      "--danger-7": "Marks the border of an invalid cell.",
    },
    enhance: codeEntry,
  };
  if (entry.slug === "textarea") return {
    cases: [
      {
        title: "Profile bio",
        note: "The example disappears when you type. The prompt below the field stays visible and the field uses it as its accessible description.",
        props: { ...structuredClone(c.examples[0].props), id: "doc-bio", placeholder: "I design trail maps.", help: "Tell hikers what you do and where you hike." },
      },
      {
        title: "Short delivery note",
        note: "Press Enter to add a drop-off location on another line. Browsers that lack content sizing start with two rows.",
        props: { id: "doc-delivery", label: "Delivery instructions", rows: 2 },
      },
      {
        title: "Edit a draft",
        note: "Supply the draft as the value to preserve its line breaks. Try adding a paragraph to see the field grow.",
        props: { id: "doc-draft", label: "Trail report", rows: 6, value: "The south loop is open.\n\nThe bridge near the lake is closed for repairs. Follow the signs for the ridge trail." },
      },
    ],
    measure: "textarea",
    geometry: "The field spans the available width. It leaves four spacing units on each side of the text and three above and below.",
    tokens: {
      "--neutral-a2": "Fills the writing area.",
      "--neutral-7": "Colors the border on hover.",
      "--neutral-11": "Colors the help text.",
    },
  };
  if (entry.slug === "tag-input") {
    const tag = parts(c.root).find(part => part.part === "tag");
    const template = render({ ...c, root: tag }, { tags: ["Topic"] });
    return {
      cases: [
        {
          title: "Add a topic",
          note: "Type a topic and press Enter. The script trims spaces at both ends and skips exact duplicates.",
          props: { ...structuredClone(c.examples[0].props), id: "doc-topic", tags: ["design"] },
        },
        {
          title: "Start with an empty field",
          note: "Paste a phrase and press Enter to keep it as one tag. The example uses a template for the first chip.",
          html: render(c, { id: "doc-place", label: "Places", tags: [], placeholder: "New York" })
            .replace("<input ", `<template>${template}</template><input `),
        },
        {
          title: "Remove a label",
          note: "Tab to a remove button and press Space, or press Backspace in the empty field to remove the last label.",
          props: { id: "doc-labels", label: "Issue labels", tags: ["bug", "web"] },
        },
      ],
      measure: "div.items-center",
      geometry: "The field leaves one spacing unit before the first chip and four after the text. Each chip ends in a square remove button.",
      tokens: {
        "--neutral-a2": "Fills the field behind the chips.",
        "--neutral-3": "Fills each chip.",
        "--neutral-11": "Colors the remove icon at rest.",
        "--accent-1-8": "Colors the field border while a button or the input has focus.",
      },
      enhance: editTags,
    };
  }
}
