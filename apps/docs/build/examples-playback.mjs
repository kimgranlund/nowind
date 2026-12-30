export function playback(c, entry, { drawnWith }) {
  if (!["video", "audio-player", "image"].includes(entry.slug)) return;
  const sample = c.examples[0].props;
  // Read the same files locally while previewing a new build.
  const url = new URL(sample.url).pathname;
  if (entry.slug === "video") {
    const movie = { url, label: sample.label };
    const poster = new URL(sample.poster).pathname;
    return {
      measure: "video",
      geometry: "The frame takes the width of its column. Its height is nine sixteenths of that width, even before a poster or video loads. The browser draws controls inside the frame.",
      tokens: {
        "--neutral-12": "Fills the frame before playback when there’s no poster.",
        "--radius-units": "Sets the scale for the rounded corners of the frame.",
        "--corner-shape": "Sets the curve of those corners in browsers that support it.",
      },
      cases: [
        {
          title: "Poster frame",
          note: "Press Play to watch the sun rise behind the hills. The poster matches the first frame so the scene stays in place as playback begins.",
          props: { ...movie, poster },
        },
        {
          title: "Without a poster",
          note: "Leave out the poster when you have no preview image. The frame keeps its height. Press Play to load the clip.",
          props: movie,
        },
        {
          title: "Written description",
          note: "Describe the action below a silent video so people can follow the scene without playing it.",
          html: `<figure class="flex flex-col gap-2">
  ${drawnWith(c.id, { ...movie, poster })}
  <figcaption class="fg-neutral-11">Three birds cross the valley as the sun rises above the hills. The sky turns from purple to blue.</figcaption>
</figure>`,
        },
      ],
    };
  }

  if (entry.slug === "audio-player") {
    const sound = { url, label: sample.label };
    return {
      measure: "audio",
      geometry: "The player spans its column. The browser sets the height and decides which controls fit. The caption and transcript use the page’s type and spacing.",
      tokens: {
        "--neutral-11": "Colors the visible recording title.",
        "--font-body": "Sets the typeface for the transcript.",
        "--F": "Scales the caption and its gap from the player. The browser sizes the playback controls.",
      },
      cases: [
        {
          title: "Named clip",
          note: "Press Play to hear a three-second sound effect. The label identifies the clip to screen readers even when there’s no visible title.",
          props: sound,
        },
        {
          title: "Visible title",
          note: "When listeners are choosing between clips, show the name above the controls. Include the duration so they know how long each clip takes.",
          html: `<figure class="flex flex-col gap-2 max-w-form">
  <figcaption class="fg-neutral-11">Knock at the door · 3 seconds</figcaption>
  ${drawnWith(c.id, sound)}
</figure>`,
        },
        {
          title: "Transcript",
          note: "Tab to Transcript and press Enter or Space to read the sound description. Opening it leaves playback alone.",
          html: `<div class="flex flex-col gap-4 max-w-form">
  ${drawnWith(c.id, sound)}
  <details class="group">
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Transcript<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <p class="text-base">Two knocks, a short pause, then three more knocks.</p>
  </details>
</div>`,
        },
      ],
    };
  }

  if (entry.slug === "image") {
    const picture = { url, alt: sample.alt };
    return {
      measure: "img",
      geometry: "The feature frame stays at 16:9. Both square examples have the same width and height. Changing the fit affects the visible picture inside the frame, so the measurements stay the same.",
      tokens: {
        "--radius-units": "Scales the corner radius of the feature and square frames.",
        "--corner-shape": "Sets the curve of the frame corners in browsers that support it.",
        "--F": "Scales the small decorative image beside the text.",
      },
      cases: [
        {
          title: "Wide feature",
          note: "Use a wide frame for a landscape. The picture and frame share a 16:9 aspect ratio, so the whole scene fits.",
          props: { ...picture, variant: "feature" },
        },
        {
          title: "Fill a square",
          note: "Cover trims both sides of the landscape to fill the square. Check that the birds and sun are still in view.",
          props: { ...picture, variant: "square", fit: "cover" },
        },
        {
          title: "Keep the whole scene",
          note: "Contain preserves the edges of the landscape. The extra space above and below the picture belongs to the square frame.",
          props: { ...picture, variant: "square", fit: "contain" },
        },
        {
          title: "Decorative thumbnail",
          note: "The title already identifies the scene. An empty alt attribute tells screen readers to skip the thumbnail.",
          html: `<div class="flex items-center gap-2">
  <img class="block size-8 p-0 shrink-0 rounded-full object-cover" src="${url}" alt="">
  <span class="text-base">Sunrise over the valley</span>
</div>`,
        },
      ],
    };
  }
}
