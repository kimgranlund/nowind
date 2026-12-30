export function data(c, entry) {
  const sample = id => c.examples.find(item => item.id === id).props;
  if (entry.slug === "chart") {
    // The contract's stacked example has period buttons. This chart shows just one period.
    const { children, ...stacked } = sample("stacked");
    const members = sample("members");
    return {
      measure: "figure", panel: true,
      tokens: {
        "--neutral-0": "Fills the chart card.",
        "--neutral-5": "Draws the horizontal grid lines.",
        "--neutral-11": "Colors the axis labels and description.",
        "--accent-1-9": "Colors the default columns, line and range bars.",
      },
      geometry: "A card adds six spacing units on each side of the caption and plot. Remove the frame to give long labels more room. A snapshot drops the axes and gives the marks the full inner width.",
      cases: [
        {
          title: "Monthly columns",
          note: "Start columns at zero so their heights reflect the amounts. Revenue rose from €32,000 in January to €48,000 in June.",
          props: sample("revenue"),
        },
        {
          title: "Stacked columns",
          note: "List the plans in the same order as the parts of each column. August’s 22 enrollments include 7 Basic, 6 Plus and 9 Pro.",
          props: stacked,
        },
        {
          title: "Histogram",
          note: "Group sessions into equal intervals before drawing the bars. The busiest interval is 15 to 18 minutes, with 46 sessions.",
          props: {
            ...sample("histogram"), frame: "none",
            label: "Session length in minutes",
            description: "Three-minute intervals",
            summary: "The largest group is 46 sessions lasting 15 to 18 minutes.",
          },
        },
        {
          title: "Line with a missing value",
          note: "Keep September 25 in the series without a value. A dashed line bridges the gap and the table reports “No data” for that day.",
          props: {
            ...members,
            label: "Active members in September",
            description: "Daily active members, September 21–30",
            summary: "Daily active membership ranged from 64 to 76. The September 25 count is missing.",
            data: members.data.map(({ label, ...point }) => ({ label: label.split(" ")[1], title: label, ...point })),
          },
        },
        {
          title: "Area with a custom scale",
          note: "The scale starts at $180 to show small changes in the closing price. The price rose from $182.40 to $191.60 over 12 days.",
          props: { ...sample("price"), frame: "none", label: "ACME share price" },
        },
        {
          title: "Daily ranges",
          note: "Use a shared scale for the daily low and high. Wednesday has the highest forecast temperature at 12 °C.",
          props: { ...sample("forecast"), frame: "none", label: "Forecast in °C", summary: "Wednesday is warmest at 12 °C. Friday has the lowest temperature at −4 °C." },
        },
        {
          title: "Revenue snapshot",
          note: "Lead with June’s figure when space is tight. The columns still show the preceding five months, and the table keeps the exact amounts.",
          props: { ...sample("snapshot-revenue"), summary: sample("revenue").summary },
        },
      ],
    };
  }
  if (entry.slug === "progress") return {
    measure: "progress",
    tokens: {
      "--neutral-5": "Fills the empty track.",
      "--neutral-12": "Fills the completed part of the bar.",
      "--neutral-11": "Colors the text beside the task label.",
    },
    geometry: "The bar spans the width of its container, two spacing units below the label row. The value changes the length of the fill inside the track.",
    cases: [
      {
        title: "Percentage",
        note: "The default maximum is 100. Set the value to 64 and print 64% beside the task so readers can see the exact amount.",
        props: { ...sample("upload"), label: "Uploading photos" },
      },
      {
        title: "Item count",
        note: "Set the maximum to the number of files. With 9 of 12 files imported, the bar fills three quarters of the track.",
        props: { id: "doc-import", label: "Importing", value: 9, max: 12, text: "9 of 12 files" },
      },
      {
        title: "Unknown total",
        note: "Omit the value while the app counts files. The moving bar stays still with reduced motion, so keep the current task visible in words.",
        props: { id: "doc-sync", label: "Syncing", text: "Counting files…" },
      },
      {
        title: "Complete",
        note: "When the value reaches the maximum, confirm what finished. The label and count still make sense without the bar.",
        props: { id: "doc-import-done", label: "Imported", value: 12, max: 12, text: "12 of 12 files" },
      },
    ],
  };
  if (entry.slug === "stat") return {
    measure: ".space-y-1", panel: true,
    tokens: {
      "--font-display": "Sets the typeface for the main figure.",
      "--neutral-11": "Colors the label and comparison note.",
      "--success-11": "Colors a change in the preferred direction.",
      "--danger-11": "Colors a change in the opposite direction.",
    },
    geometry: "The card has six spacing units of padding on each side and one unit between lines. The headline uses a larger figure and four units of space between the figure and the rule at the start.",
    cases: [
      {
        title: "Revenue growth",
        note: "Pair the amount with a percentage and a period. Here, revenue is up 12% compared with last month.",
        props: { ...sample("revenue"), change: "Up 12%" },
      },
      {
        title: "Shorter wait",
        note: "A shorter wait is an improvement. Set both trend and good to down so the falling arrow shows a favorable change.",
        props: { label: "Wait time", value: "4 min", trend: "down", good: "down", change: "Down 20%", note: "vs. last week" },
      },
      {
        title: "Longer wait",
        note: "Keep down as the preferred direction when wait time rises. The arrow points up and the text tells readers how much longer people waited.",
        props: { label: "Wait time", value: "6 min", trend: "up", good: "down", change: "Up 20%", note: "vs. last week" },
      },
      {
        title: "Headline total",
        note: "Give a headline figure a full row on a phone. When there’s no earlier figure to compare with, use the note for the reporting period.",
        props: { label: "Active users", value: "2.4M", size: "headline", note: "June 2026" },
      },
    ],
  };
  if (entry.slug === "timeline") return {
    measure: "ol",
    tokens: {
      "--neutral-2": "Draws the rule between events.",
      "--neutral-11": "Colors timestamps and neutral icons.",
      "--success-11": "Colors the icon for a successful event.",
      "--danger-11": "Colors the icon for a failed event.",
    },
    geometry: "Each marker sits in a six-unit square, four spacing units from the text. The rule stretches when a title wraps and stops at the last marker.",
    cases: [
      {
        title: "Deployment history",
        note: "Put the successful deployment first. The timestamps show how much time passed between the merge and the release.",
        props: sample("deploy"),
      },
      {
        title: "Failed delivery",
        note: "Describe the problem in the event title. A reader can tell why the delivery failed even if the warning icon is missing.",
        props: { items: [
          { title: "Delivery failed because the building was locked", time: "June 8, 10:25", icon: "warning", tone: "danger" },
          { title: "Out for delivery", time: "June 8, 08:10", icon: "truck", tone: "accent" },
          { title: "Parcel shipped", time: "June 7, 16:35", icon: "package" },
        ] },
      },
      {
        title: "First event",
        note: "Start with a single event when a record is new. The list adds a connecting rule only when there’s another event.",
        props: { items: [{ title: "Project created", time: "June 2, 09:00", icon: "plus" }] },
      },
    ],
  };
}
