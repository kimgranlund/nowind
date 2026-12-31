// Each size has its own HTML. The edits below name the cards to change.
export const widgetGuidance = {
  "weather": {
    task: "Show rain arriving an hour earlier in Amsterdam.",
    adapt: "In the medium card’s 17:00 column, change ph-cloud to ph-cloud-rain and replace 21° with 20°.",
    result: "The first rain icon appears at 17:00 above 20°. The small card still shows the current temperature of 22°.",
    behavior: "Phosphor supplies the weather icons. Your app fetches the forecast and updates the readings, range bars and current temperature marker.",
  },
  "metric": {
    task: "Compare this week’s daily average with a goal of 10,000 steps.",
    adapt: "In the large chart, replace “9,384.5 AVG” with “10,000 GOAL”. Change the dashed line’s --y value from 75.08% to 80% on the 12,500 scale.",
    result: "The line meets the 10,000 tick just below the top of the last bar. The small and medium charts still show only the bars.",
    behavior: "CSS positions the bars and line using the percentages in the HTML. When the data changes, update those percentages, the figures, the tooltips and the hidden table together.",
  },
  "calendar": {
    task: "Remove a canceled team lunch from today’s schedule.",
    adapt: "In the medium card, delete the row containing Team lunch, including its start and end times. Change “3 events” to “2 events”.",
    result: "Meeting with Jen and Dental appointment remain under Today. The date on the small card and the highlighted day on the large card stay the same.",
    behavior: "The date and event list are fixed. Your app reads the calendar, counts the day’s events and marks today in the month grid.",
  },
  "year-progress": {
    task: "Advance the large card by one week.",
    adapt: "In the large card, copy the classes from dot 25 to dot 26, then from dot 24 to dot 25. Change 46% to 48% and week 25 to week 26 in both the text and the grid’s aria-label.",
    result: "The last dot in the second row now marks week 26. The first 25 dots show completed weeks and the figure reads 48%. The small and medium cards stay at week 25 and 46%.",
    behavior: "CSS draws the dots. Your app calculates the percentage and updates the week label, accessible description and dot styles as time passes.",
  },
  "choice": {
    task: "Offer Porto in place of Lisbon for the team offsite.",
    adapt: "In each card, change the Lisbon radio input’s value and the text in its label to “Porto”. Keep each group’s name.",
    result: "Porto appears first in the small and large lists and as the first chip in the medium card. Selecting it leaves the other cards unchanged.",
    behavior: "The browser allows one choice per group. Connect Vote in the medium and large cards to your app to submit the selected value and refresh the count.",
  },
  "compare": {
    task: "Show how much a customer saves with a lower yearly price.",
    adapt: "Change €120 to €108 and €24 to €36 in all three cards, including the large card’s “Over a year” total. Keep the monthly price at €12.",
    result: "The small card shows €108 a year. The medium and large cards show €36 in savings, and the large card compares €144 with €108.",
    behavior: "The medium and large cards use native radio buttons. Use your app to update aria-pressed and the price on the small card and handle Continue on the large card.",
  },
  "product": {
    task: "Show the Fjord daypack while it’s out of stock.",
    adapt: "In the large card, change “In stock” to “Sold out” and replace success with neutral in all three badge color classes. In the medium and large cards, add disabled to the Add to bag button.",
    result: "The large card shows a Sold out badge. The medium and large cards keep their buttons, but neither accepts a click. The small card still shows the price.",
    behavior: "Your app checks inventory and adds the selected product to the bag when it’s available.",
  },
  "stay": {
    task: "Quote a three-night stay at the same nightly rate.",
    adapt: "In the large card, change “19–23 June” to “19–22 June”, €560 to €420 and the 4 in “for 4 nights” to 3.",
    result: "The large card shows €420 for 3 nights near Reserve. The small and medium cards still quote €140 a night.",
    behavior: "The dates and price are sample text. Your booking service checks availability, calculates the total and handles Reserve.",
  },
  "gallery": {
    task: "Link a preview to a 24-photo album.",
    adapt: "Change “16 photos” to “24 photos” in every card. In the large card, replace “See all 16” with “See all 24” and set the link’s href to your album URL.",
    result: "The small carousel keeps five photos, the medium row keeps four and the large grid keeps six. The link below the grid opens the full album.",
    behavior: "The browser scrolls the small carousel and CSS snaps each photo into place. The images are embedded in the HTML. Replace each image’s src and alt together.",
  },
  "stocks": {
    task: "Show the opening price to the cent on the chart.",
    adapt: "In the large card, change the dashed line’s label from “$208.6 OPEN” to “$208.64 OPEN”. Keep the line’s position.",
    result: "The label now matches the $208.64 Open figure below the chart. The small and medium cards still show the price and change without an opening line.",
    behavior: "The chart shows a snapshot. Your app supplies quotes and updates the plotted points, change badge, tooltips and hidden table together.",
  },
  "todo": {
    task: "Start with the call to the plumber marked complete.",
    adapt: "In each card, add checked to the checkbox for “Call the plumber” and change “2 of 6” to “3 of 6”.",
    result: "All three visible tasks start checked on the small card. The medium and large cards show three checked and three unchecked tasks.",
  },
  "clock": {
    task: "Compare Amsterdam with London for a meeting in June.",
    adapt: "In the medium card’s second column, replace New York with London, 08:32 with 13:32 and −6 h with −1 h.",
    result: "The medium card shows London one hour behind Amsterdam. Its time and offset match London’s row in the large card.",
  },
  "now-playing": {
    task: "Show playback halfway through the track.",
    adapt: "In the medium and large cards, set each progress element’s value to 121 and keep max at 242. Change “1:35 of 4:02” to “2:01 of 4:02” beside Played and inside each progress element.",
    result: "Both bars fill halfway and the labels show 2:01 elapsed. The small card keeps just the cover, track and artist.",
  },
  "inbox": {
    task: "Show who sent a revised invoice and give readers a way to open their mail.",
    adapt: "In the medium and large cards, change Ravi Bhatt’s subject from “June invoice attached” to “Revised June invoice”. In the large card, replace # in the “Open the inbox” link with your inbox URL.",
    result: "The new subject appears under Ravi’s name in both lists. The large card links to the inbox below the four messages. The small card still shows 12 unread.",
    behavior: "The message rows are plain text. Your app loads recent mail and counts unread messages. The browser follows the link you supply.",
  },
  "news": {
    task: "Update the lead story when the new ferry fares take effect.",
    adapt: "In each card, replace the first headline with “Lower ferry fares start today” and change “42 min ago” to “5 min ago”. Keep the ferry image and its alt text.",
    result: "All three cards lead with the updated headline and time from Harbour Times. The large card still lists two more stories below it.",
    behavior: "The headlines and times are static. Your app refreshes the feed and adds links if readers should be able to open each story.",
  },
};
