import { render } from "../../../packages/components/lib/render.mjs";

export function choices(c, entry) {
  const sample = id => structuredClone(c.examples.find(example => example.id === id).props);

  if (entry.slug === "form-controls") return {
    cases: [
      {
        title: "Checkbox",
        note: "Include this choice with the rest of the form. Click the label or press Space to change it.",
        props: sample("checkbox"),
      },
      {
        title: "Switch",
        note: "Keep the setting name the same in both states. Handle the change event in your app to apply the preference immediately.",
        props: sample("switch"),
      },
      {
        title: "Radio buttons",
        note: "These native radios share a name so selecting one clears the other. Tab into the group and use the arrow keys to change the billing period.",
        html: `<fieldset class="flex flex-col gap-2 border-0 p-0">
  <legend class="text-sm font-semibold pb-2">Billing period</legend>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-period" value="monthly" checked><span>Monthly</span></label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-period" value="yearly"><span>Yearly</span></label>
</fieldset>`,
      },
      {
        title: "Mixed checkbox",
        note: "The dash means only some notifications are on. Press Space to clear the mixed state, then see Select all for the code that keeps a parent in sync with its list.",
        props: sample("mixed"),
        enhance: function showMixed(root) {
          root.querySelector("input[data-indeterminate]").indeterminate = true;
        },
      },
      {
        title: "Disabled checkbox",
        note: "Explain why this setting is locked. A disabled checkbox skips the Tab order and keeps its current state.",
        props: { label: "Security alerts (required)", checked: true, disabled: true },
      },
    ],
    measure: "input",
    geometry: "Checkboxes and radios leave three spacing units between the mark and its label. A switch keeps the same height and sits at the end of the row, at least four units from its label.",
    tokens: {
      "--check-size": "Sets the height of all three marks and the width of checkboxes and radios.",
      "--check-accent": "Fills checked and mixed marks.",
      "--font-control": "Sets the label typeface.",
    },
  };

  if (entry.slug === "select") return {
    cases: [
      {
        title: "Selected value",
        note: "Set the value to the text of an option to show a saved choice. Omit the starting value to let the browser select the first option.",
        props: { id: "doc-week", label: "Week starts on", options: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], value: "Monday" },
      },
      {
        title: "Long option",
        note: "In browsers that support customizable selects, the closed field truncates a long value. Open the picker to read the full name.",
        props: {
          id: "doc-office", label: "Pickup location", size: "lg",
          options: ["Central Library, second floor, community programs desk", "City Hall, lobby", "East Branch", "Main Station", "West Branch"],
        },
      },
      {
        title: "Disabled select",
        note: "Use a disabled field when the whole choice is locked. To block a single option, use native HTML as shown in Groups.",
        props: { id: "doc-format", label: "Export format (set by admin)", options: ["CSV", "JSON", "PDF", "TSV", "XLSX"], value: "CSV", disabled: true, size: "sm" },
      },
    ],
    measure: "select",
    geometry: "The text starts half a control height from the edge. In a customizable select, the caret fills a square slot at the end, so that edge needs no extra padding.",
    tokens: {
      "--neutral-a2": "Fills the closed field.",
      "--neutral-7": "Colors the border on hover.",
      "--font-control": "Sets the typeface for the label and selection.",
    },
  };

  if (entry.slug === "combobox") {
    const country = { ...sample("country"), id: "doc-country" };
    return {
      cases: [
        {
          title: "Suggestions",
          note: "Type F to look for Finland or France. A country outside this short list, such as Japan, is also valid.",
          props: country,
        },
        {
          title: "Saved text",
          note: "Keep an existing answer even if it falls outside the suggestions. Edit the city in place or replace it with another name.",
          props: { id: "doc-city", label: "City", options: ["Lisbon", "Madrid", "Paris"], value: "Lyon" },
        },
        {
          title: "Two stops",
          note: "Give each stop its own input ID and suggestion list. These two fields use the same component with different labels and options.",
          html: `<div class="flex flex-col gap-4">
  ${render(c, { id: "doc-origin", label: "From", options: ["Boston", "New York", "Philadelphia"] })}
  ${render(c, { id: "doc-destination", label: "To", options: ["Baltimore", "Richmond", "Washington"] })}
</div>`,
        },
      ],
      measure: "input",
      geometry: "Two spacing units separate the label from the field. The input is eight units high with four units of padding at each end. The browser draws the suggestion popup.",
      tokens: {
        "--neutral-a2": "Fills the text field.",
        "--neutral-7": "Colors the border on hover.",
        "--field-font": "Sets the typeface for typed text.",
        "--font-control": "Sets the label typeface.",
      },
    };
  }

  if (entry.slug === "choice-group") return {
    cases: [
      {
        title: "One answer",
        note: "Set a starting plan when you know the current choice. The arrow keys move focus and select a different plan.",
        props: { ...sample("plan"), id: "doc-plan", value: "Team" },
      },
      {
        title: "Several answers",
        note: "Turn on multiple to let people check any combination, including none. Tab between checkboxes and press Space to toggle each one.",
        props: { id: "doc-alerts", label: "Send alerts by", options: ["Email", "Text message", "Push notification"], multiple: true, value: "Email" },
      },
      {
        title: "Chips",
        note: "Use short labels that can wrap onto another row. Tab between chips to see the focus border, then press Space to select a topic.",
        props: { ...sample("chips"), id: "doc-interests" },
      },
      {
        title: "Cards",
        note: "Use cards when each option needs a price and a short explanation. Click anywhere on a card to choose that plan.",
        props: { ...sample("cards"), id: "doc-card-plan", value: "Team" },
      },
      {
        title: "Joined rows",
        note: "Keep related options in one frame when people compare the same details in each row. The name, price and description all belong to the radio label.",
        props: { ...sample("joined"), id: "doc-joined-plan", value: "Business" },
      },
    ],
    measure: "label",
    geometry: "A list leaves three spacing units between each input and its text. Chips wrap with a two-unit gap. Cards and joined rows pad each side by four units, with a one-pixel seam between joined rows.",
    tokens: {
      "--check-size": "Sets the size of the visible checkboxes and radios.",
      "--check-accent": "Fills a checked mark.",
      "--neutral-6": "Outlines each chip, including selected chips, until it receives focus.",
      "--neutral-12": "Fills selected chips.",
      "--accent-1-8": "Marks the edge of a focused chip.",
    },
  };
}
