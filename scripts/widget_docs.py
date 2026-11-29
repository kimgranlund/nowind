"""Each widget (a glanceable card at three sizes): slug, the release it shipped in, name, Phosphor icon, group, summary,
the components it is built from, and use and avoid. Its examples are its trees in contracts/widgets/{slug}.json, drawn by
scripts/contracts.mjs at each size, so the markup is never written twice."""

WIDGETS = [
    {
        "slug": "weather", "since": "unreleased", "name": "Weather", "icon": "ph-cloud-sun", "group": "Everyday",
        "summary": "The condition and temperature now, the next hours across a medium widget, and the days ahead as low-to-high bars in a large one.",
        "components": ["icon", "chart"],
        "use": ["Lead with the temperature as a figure; the condition and place sit in the header.", "Mark today in the days ahead (current), so the eye starts there."],
        "avoid": ["More than six hours across a medium widget; the figures crowd.", "Colour as the only sign of rain: the icon says it too."],
    },
    {
        "slug": "metric", "since": "unreleased", "name": "Metric", "icon": "ph-chart-bar", "group": "Everyday",
        "summary": "One measure over time: this period's figure with its unit, over a column for each period with the current one solid and a dashed average line.",
        "components": ["chart"],
        "use": ["Mark the current period (current), so it stays solid while the others step back.", "Say what the figure is (Avg this week) and print its unit beside it."],
        "avoid": ["More than about twelve periods in a small widget; the columns turn to slivers.", "A reference line nobody asked for: draw the average only when it helps read the bars."],
    },
    {
        "slug": "calendar", "since": "unreleased", "name": "Calendar", "icon": "ph-calendar-dots", "group": "Everyday",
        "summary": "Today's date at a glance, today's events with their times, and the month as a dot grid with today in the accent.",
        "components": [],
        "use": ["Give each event its calendar's tone, so work and personal read apart.", "Mark today as current in the month, so the eye lands on it."],
        "avoid": ["More events than fit a medium widget; say how many in the header (4 events) and show the next ones.", "Day numbers in the dots; the grid reads as a shape, and the label says the date."],
    },
    {
        "slug": "year-progress", "since": "unreleased", "name": "Year progress", "icon": "ph-circles-four", "group": "Everyday",
        "summary": "How far through the year you are: the share as a figure in a small widget, and a dot for each week, the weeks gone filled and this one in the accent, in medium and large ones.",
        "components": [],
        "use": ["Count something with a clear end: the weeks of a year, the days of a sprint, the steps of a plan.", "Print the share as well; the dots give the shape, the number the reading."],
        "avoid": ["More than about sixty dots in a small widget; they turn to specks."],
    },
]
