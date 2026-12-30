import { render } from "../../../packages/components/lib/render.mjs";

// Only the native inputs take disabled. Neither slider contract has a disabled prop.
function disabledRanges(contract, props) {
  return render(contract, props).replaceAll("<input ", "<input disabled ");
}

function showValue(root) {
  const slider = root.querySelector("input");
  const value = root.querySelector("[data-value]");
  slider.addEventListener("input", () => { value.textContent = slider.value; });
}

function stepNumber(root) {
  const input = root.querySelector("input");
  for (const button of root.querySelectorAll("[data-step]")) {
    button.addEventListener("click", () => {
      const before = input.value;
      if (button.dataset.step === "up") input.stepUp();
      else input.stepDown();
      if (input.value !== before) input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
}

function rate(root) {
  const stars = root.querySelectorAll("button[data-value]");
  const count = root.querySelector("span");
  stars.forEach((button, score) => {
    button.addEventListener("click", () => {
      stars.forEach((star, index) => {
        star.setAttribute("aria-pressed", String(star === button));
        const icon = star.querySelector("[data-fill]");
        const [on, off] = icon.dataset.fill.split(" ");
        icon.classList.toggle(on, index <= score);
        icon.classList.toggle(off, index > score);
      });
      if (count) count.textContent = `${button.dataset.value} of ${stars.length}`;
    });
  });
}

const trackTokens = {
  "--neutral-5": "Colors the unselected track.",
  "--neutral-12": "Fills the selected part of the track.",
  "--border-width": "Sets the width of the ring around each handle.",
};

export function numbers(c, entry) {
  if (entry.slug === "slider") {
    const volume = { ...c.examples[0].props, id: "doc-volume" };
    return {
      cases: [
        {
          title: "Volume",
          note: "The Utility script updates the number as you drag or press an arrow key. In A2UI, bind value to a data path to keep the number in sync.",
          props: volume,
        },
        {
          title: "Zoom in steps",
          note: "Set a step of 25 to offer zoom levels from 50% to 200%. Include the unit in the label so it stays visible as the value changes.",
          props: { id: "doc-zoom", label: "Zoom (%)", min: 50, max: 200, step: 25, value: 100 },
        },
        {
          title: "Negative and positive values",
          note: "Start at zero when a setting can move in either direction. Try reducing the bass by half a decibel.",
          props: { id: "doc-gain", label: "Bass (dB)", min: -6, max: 6, step: 0.5, value: 0 },
        },
        {
          title: "Disabled volume",
          note: "When the device is offline, keep its last setting visible. Add disabled to the native input to skip it in the Tab order.",
          html: disabledRanges(c, volume),
        },
      ],
      measure: "input",
      geometry: "The input spans the width of the label row. Its height matches the round handle, with the thinner track centered underneath.",
      tokens: trackTokens,
      enhance: showValue,
    };
  }
  if (entry.slug === "range-slider") {
    const price = structuredClone(c.examples[0].props);
    return {
      cases: [
        {
          title: "Price filter",
          note: "Drag either handle to change the price in €10 steps. The unit appears before both amounts.",
          props: price,
        },
        {
          title: "Year limits",
          note: "Set the minimum to the first year in the archive. Home on the lower handle and End on the upper handle select the full archive.",
          props: { label: "Year", min: 1990, max: 2025, low: 2005, high: 2020 },
        },
        {
          title: "Handles together",
          note: "Choose exactly three nights by setting both limits to three. Tab between the overlapping handles to adjust either limit.",
          props: { label: "Nights", min: 1, max: 7, low: 3, high: 3 },
        },
        {
          title: "Disabled filter",
          note: "When the price filter is unavailable, add disabled to both inputs. Disabling just one leaves the other handle active.",
          html: disabledRanges(c, price),
        },
      ],
      measure: ".range-pair",
      geometry: "Two inputs share one grid cell. The track spans its full width and the fill stretches from the lower value to the upper value.",
      tokens: trackTokens,
      controls: true,
    };
  }
  if (entry.slug === "number-field") {
    const seats = { ...c.examples[0].props, id: "doc-seats" };
    return {
      cases: [
        {
          title: "Seat count",
          note: "Choose 1 to 50 seats. The buttons use the same step and limits as the input’s Up and Down arrow keys.",
          props: seats,
        },
        {
          title: "Empty field",
          note: "Leave out the starting value when you need a count from the customer. An empty field is valid until you add required to the input.",
          props: { id: "doc-guests", label: "Guests (1–8)", min: 1, max: 8, unit: "guests" },
        },
        {
          title: "Packs of six",
          note: "Set the minimum and step to six for items sold by the pack. Type 7 to see a step mismatch, then press Up to reach 12.",
          props: { id: "doc-bottles", label: "Bottles (packs of 6)", min: 6, max: 60, step: 6, value: 12, unit: "bottles" },
        },
        {
          title: "Over the limit",
          note: "A smaller room has only four seats. Keep the original request visible so the customer can correct it with the minus button.",
          props: { ...seats, label: "Seats (up to 4)", value: 5, max: 4 },
        },
      ],
      measure: ".h-8",
      geometry: "The field shares one border across the input and both buttons. Each square button sits one spacing unit from the side, with the same gap before the input.",
      tokens: {
        "--neutral-a2": "Fills the field behind the number and both buttons.",
        "--neutral-7": "Shows the field edge on hover.",
        "--accent-1-8": "Marks focus anywhere inside the field.",
        "--danger-7": "Marks an invalid number.",
      },
      enhance: stepNumber,
    };
  }
  if (entry.slug === "rating") return {
    cases: [
      {
        title: "Review a score",
        note: "Choose a star to update the count with the Utility script. In A2UI, your app must update the text when the score changes.",
        props: structuredClone(c.examples[0].props),
      },
      {
        title: "No rating yet",
        note: "Set the initial value to zero for a new review. All five stars start empty and none is pressed.",
        props: { label: "Rate your visit", value: 0, text: "Unrated" },
      },
      {
        title: "Three choices",
        note: "Supply three names for a shorter scale. Each name becomes a button’s accessible label, even without a visible count.",
        props: { label: "Rate the delivery", stars: ["Poor", "Fair", "Excellent"], value: 2 },
      },
    ],
    measure: "button",
    geometry: "Each star sits inside a square button. The button edges touch, with padding around each icon and a separate gap before the optional count.",
    tokens: {
      "--warning-9": "Fills stars through the chosen score.",
      "--neutral-7": "Colors the remaining stars.",
      "--neutral-11": "Colors the optional count.",
    },
    enhance: rate,
  };
}
