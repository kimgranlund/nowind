// Keep the organizer, web palette, printed mark and the act on the homepage together.
const editions = [
  ["catnap", "#ffca32", "#171514", "#ff8276", "999rem", 750, 2,
    "A cat playing a record", "A paw on the record, a pair of paws on the ticket. The round buttons borrow their shape from the vinyl.",
    0, "Who put that B-side on at 45?"],
  ["signal", "#ff4826", "#141211", "#fff5db", "0", 800, 2,
    "Lightning across a burst of black rays", "The bolt cuts through a field of straight lines. Look for the same cut in the corner of your selected seat.",
    1, "Eight bars. Two samplers. Live at 9:30."],
  ["moonpool", "#14254b", "#ffdeac", "#ffa494", ".45rem", 400, 1,
    "A moon reflected on water", "A copper moon sits just above the water. On a small ticket, three strokes stand in for the reflection.",
    2, "At eleven, Lumen Vale takes us to the last record."],
  ["lunar-garden", "#33101f", "#ffead4", "#f7aba7", ".4rem", 400, 1,
    "A pink lily in bloom", "The lily opens across the poster. Keep the tips of its petals apart so you can still see the flower in a single ink.",
    1, "Loop Service records the room before the drummer starts."],
  ["moon-garden", "#15122f", "#fff2de", "#ccc4ff", "999rem", 400, 1,
    "An engraved crescent and star", "A single star hangs in the hollow of the crescent. Leave a little sky between them, even on the smallest stamp.",
    2, "Listen for the piano at eleven."],
  ["hot-wax", "#ffeacd", "#c52916", "#201711", "999rem", 800, 2,
    "A dancing cat carrying a record", "The cat steps forward and the letters lean with it. Keep the space between the shoes open so the stride reads at a glance.",
    0, "Bring your dancing shoes. Kit’s bringing the singles."],
  ["relay-radio", "#ff6013", "#181311", "#ffecbb", ".2rem", 800, 3,
    "Offset broadcast rings on orange", "The rings spread out from the transmitter. The heavy rules around the show time echo the lines in the broadcast mark.",
    1, "Listen for the room. Loop Service opens with a recording of the crowd."],
  ["relay", "#0c0c0d", "#d8ff13", "#faf9ee", "0", 800, 1,
    "A glowing wire loop", "The wire crosses itself as it runs across the poster. Watch how the crossing survives when the ticket loses its neon ink.",
    0, "Kit to Loop Service to Lumen Vale. Three sets, two handoffs."],
];

function theme([id, paper, ink, spot, shape, weight, width, alt, story, act, lead]) {
  const name = id.replaceAll("-", " ").replace(/\b\w/g, c => c.toUpperCase());
  const display = weight === 400 ? 'Georgia, serif' : '"Inter Tight", "Inter", system-ui, sans-serif';
  const voice = ["signal", "moon-garden", "relay", "relay-radio"].includes(id) ? "var(--font-mono)" : "var(--font-body)";
  const onSpot = ["catnap", "signal", "relay-radio"].includes(id) ? "var(--neutral-12)" : "var(--bg-page)";
  const reverse = id === "catnap" ? "#fff5d9" : "var(--bg-page)";
  const css = `:root {
  --bg-page: ${paper};
  --neutral-12: ${ink};
  --accent-1-9: ${spot};
  --accent-1-contrast: ${onSpot};
  --font-heading: ${display};
  --border-width: ${width}px;
  --button-radius: ${shape === "0" ? "0px" : shape};
  --button-bg: var(--neutral-12);
  --button-fg: ${reverse};
  --button-bg-hover: var(--accent-1-9);
  --night-label: ${voice};
  --night-weight: ${weight};
  --night-rule: var(--border-width) solid var(${id.endsWith("-garden") ? "--accent-1-9" : "--neutral-12"});
}
`;
  return [id, { id, name, paper, ink, spot, shape, display, voice, weight, width, alt, story, act, lead, css }];
}

export const themes = Object.fromEntries(editions.map(theme));
export const pages = { index: "Home", lineup: "Lineup", visit: "Visit", tickets: "Tickets", "design-system": "Design system" };
export const base = "site/playground/night-shift";
