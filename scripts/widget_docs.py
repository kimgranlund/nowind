"""Each widget (a glanceable card at three sizes): slug, the release it shipped in, name, Phosphor icon, group, summary,
the components it is built from, and use and avoid. Its examples are its trees in contracts/widgets/{slug}.json, drawn by
scripts/contracts.mjs at each size, so the markup is never written twice."""

WIDGETS = [
    {
        "slug": "weather", "since": "0.24.0", "name": "Weather", "icon": "ph-cloud-sun", "group": "Everyday",
        "summary": "The temperature now as the figure, the next hours along a medium widget, and the week ahead as low-to-high bars in a large one, with a marker where today's temperature is now.",
        "components": ["icon", "chart"],
        "use": ["Lead with the temperature as the widget's figure (hero); the place and condition sit in the header, the same at every size.", "Mark today in the days ahead (current), so the eye starts there."],
        "avoid": ["More than six hours across a medium widget; the figures crowd.", "Colour as the only sign of rain: the icon says it too."],
    },
    {
        "slug": "metric", "since": "0.24.0", "name": "Metric", "icon": "ph-chart-bar", "group": "Everyday",
        "summary": "One measure over time: the measure as the heading (Steps), this period's figure with a note under it, over a column for each period with the current one solid and a dashed average line.",
        "components": ["chart"],
        "use": ["Mark the current period (current), so it stays solid while the others step back.", "Name the measure in the heading (Steps), so the figure needs no unit, and say what the figure is in a note under it (Avg this week)."],
        "avoid": ["More than about twelve periods in a small widget; the columns turn to slivers.", "A reference line nobody asked for: draw the average only when it helps read the bars."],
    },
    {
        "slug": "calendar", "since": "0.24.0", "name": "Calendar", "icon": "ph-calendar-dots", "group": "Everyday",
        "summary": "Today's date at a glance, today's events with their times, and the month as numbered dots, the days gone quiet and today in the accent.",
        "components": [],
        "use": ["Give each event its calendar's tone, so work and personal read apart.", "Mark today as current in the month, so the eye lands on it."],
        "avoid": ["More events than fit a medium widget; say how many in the header (4 events) and show the next ones.", "Painting the days gone louder than the days to come; the past is the quiet part."],
    },
    {
        "slug": "year-progress", "since": "0.24.0", "name": "Year progress", "icon": "ph-circles-four", "group": "Everyday",
        "summary": "How far through the year you are: the share as the figure over a dot for each week, the weeks gone filled and this one in the accent.",
        "components": [],
        "use": ["Count something with a clear end: the weeks of a year, the days of a sprint, the steps of a plan.", "Print the share as well; the dots give the shape, the number the reading."],
        "avoid": ["More than about sixty dots in a small widget; they turn to specks."],
    },
    {
        "slug": "choice", "since": "0.24.0", "name": "Multiple choice", "icon": "ph-list-checks", "group": "Deciding",
        "summary": "A question and its options to pick from: two in a list, three as chips, or a list with a Vote button as the widget grows.",
        "components": ["choice-group", "button"],
        "use": ["Ask one question; the widget's header says what it is for and when it closes.", "Bind the answer to the data model, so a vote reports what was chosen."],
        "avoid": ["More than three options in a small widget; send people to the medium or large one.", "Two primary buttons; one Vote is enough."],
    },
    {
        "slug": "compare", "since": "0.24.0", "name": "A or B", "icon": "ph-arrows-left-right", "group": "Deciding",
        "summary": "Two options side by side: a segmented control in a small widget, both as option cards with their price at the end in a medium one, and the facts that tell them apart and Continue in a large one.",
        "components": ["segmented", "choice-group", "button", "description-list"],
        "use": ["Show both as option cards (a choice group, display cards), each with its price at its end, so one tap picks and the choice stays visible.", "Put the figure people compare (a price) in the same place on both sides, with its period (a month, a year) beside it."],
        "avoid": ["More than two options; use Multiple choice or a pricing pattern.", "Facts that are the same on both sides; list only what tells them apart."],
    },
    {
        "slug": "product", "since": "0.24.0", "name": "Product", "icon": "ph-bag-simple", "group": "Shopping and travel",
        "summary": "Something to buy: its photo, name and price, with a line about it and Add to bag as the widget grows.",
        "components": ["image", "button", "badge"],
        "use": ["Lead with the photo; the name and price come next, the price as a figure.", "Say whether it's in stock when it might not be."],
        "avoid": ["A photo with no alt text; say what it shows.", "More than one action; Add to bag is the one."],
    },
    {
        "slug": "stay", "since": "0.24.0", "name": "Accommodation", "icon": "ph-house-line", "group": "Shopping and travel",
        "summary": "A place to stay: its photo, name and nightly price, with where it is and its rating, then its dates, what it has and Reserve as the widget grows.",
        "components": ["image", "badge", "tag", "button"],
        "use": ["Print the price with its unit (a night, for 4 nights).", "Keep what it has to three tags; the rest belongs on the stay's page."],
        "avoid": ["A rating with no scale; 4.9 reads against stars, so give it the star icon.", "Text over the photo; it fights the picture."],
    },
    {
        "slug": "gallery", "since": "0.24.0", "name": "Photo gallery", "icon": "ph-images-square", "group": "Shopping and travel",
        "summary": "An album at a glance: the photos to swipe through (a carousel in CSS, no script), four in a row, or six in a grid with a link to the rest.",
        "components": ["image", "carousel"],
        "use": ["Say how many photos there are, so people know what they're opening.", "Give each photo alt text that says what's in it."],
        "avoid": ["Captions over the photos in a small widget; the album's title is enough."],
    },
]
