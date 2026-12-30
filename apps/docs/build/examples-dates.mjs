import { render } from "../../../packages/components/lib/render.mjs";

function pickDate(root) {
  const grid = root.querySelector('[role="group"]');
  const title = root.querySelector("[data-month]").nextElementSibling;
  title.setAttribute("aria-live", "polite");
  const months = Array.from({ length: 12 }, (_, i) =>
    new Date(2027, i, 1).toLocaleDateString("en", { month: "long" }));
  const [name, year] = title.textContent.split(" ");
  const first = new Date(Number(year), months.indexOf(name), 1);
  const sample = grid.querySelector("[data-day]").cloneNode(true);
  const today = grid.querySelector('[aria-current="date"]');
  let selected = grid.querySelector('[aria-pressed="true"]')?.ariaLabel;

  function tabStop(day) {
    for (const button of grid.querySelectorAll("[data-day]")) {
      button.tabIndex = button === day ? 0 : -1;
    }
  }
  function enterMonth() {
    tabStop(grid.querySelector('[aria-pressed="true"]') || grid.querySelector("[data-day]"));
  }
  function turn(delta) {
    first.setMonth(first.getMonth() + delta);
    const heading = first.toLocaleDateString("en", { month: "long", year: "numeric" });
    title.textContent = heading;
    grid.ariaLabel = heading;
    grid.replaceChildren();
    const blanks = (first.getDay() + 6) % 7;
    for (let i = 0; i < blanks; i++) grid.append(grid.ownerDocument.createElement("span"));
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= count; i++) {
      const label = i + " " + heading;
      const day = (today?.ariaLabel === label ? today : sample).cloneNode(true);
      day.dataset.day = i;
      day.ariaLabel = label;
      day.ariaPressed = String(label === selected);
      day.querySelector("span").textContent = i;
      grid.append(day);
    }
    enterMonth();
  }
  enterMonth();
  for (const button of root.querySelectorAll("[data-month]")) {
    button.addEventListener("click", () => turn(Number(button.dataset.month)));
  }
  grid.addEventListener("click", event => {
    const day = event.target.closest("[data-day]");
    if (!day) return;
    selected = day.ariaLabel;
    for (const button of grid.querySelectorAll("[data-day]")) {
      button.ariaPressed = String(button === day);
    }
    tabStop(day);
  });
  grid.addEventListener("focusout", event => {
    if (!grid.contains(event.relatedTarget)) enterMonth();
  });
  grid.addEventListener("keydown", event => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[event.key];
    if (!step) return;
    event.preventDefault();
    const target = new Date(first.getFullYear(), first.getMonth(), Number(event.target.dataset.day) + step);
    if (target.getMonth() !== first.getMonth()) turn(Math.sign(step));
    const day = grid.querySelector('[data-day="' + target.getDate() + '"]');
    tabStop(day);
    day.focus();
  });
}

function linkDates(root) {
  const start = root.querySelector('[data-bind="start"]');
  const end = root.querySelector('[data-bind="end"]');
  function update() {
    if (start.value) end.min = start.value;
    else end.removeAttribute("min");
    if (end.value) start.max = end.value;
    else start.removeAttribute("max");
  }
  start.addEventListener("input", update);
  end.addEventListener("input", update);
}

const fieldTokens = {
  "--neutral-a2": "Fills the input behind the date or time.",
  "--neutral-7": "Draws the border on hover.",
  "--danger-7": "Draws the border when the browser marks a value invalid.",
};

export function dates(c, entry) {
  if (entry.slug === "calendar") {
    const march = { ...c.examples[0].props, id: "doc-delivery-calendar" };
    const marked = render(c, march).replace(/<button [^>]*data-day="3"[^>]*>/, button =>
      button.replace('data-day="3"', 'data-day="3" aria-current="date"').replace('class="', 'class="underline '));
    return {
      panel: true,
      cases: [
        {
          title: "Today and the selected day",
          note: "This example treats March 3, 2027 as today and underlines it. March 5 is selected until you choose a different day.",
          html: marked,
        },
        {
          title: "No date selected",
          note: "Leave the value empty when a customer needs to choose a delivery date. Tab into the month to start on the first day.",
          props: { id: "doc-delivery-calendar", month: "2027-04" },
        },
        {
          title: "Leap day",
          note: "Start on February 29 and press Right Arrow to reach March 1. Moving focus leaves February 29 selected until you confirm another date.",
          props: { id: "doc-leap-calendar", month: "2028-02", value: "2028-02-29" },
        },
      ],
      enhance: pickDate,
      measure: "[data-month]",
      geometry: "The month arrows and days use the same square button. A one-unit gap separates the seven day columns, and leading blanks keep the first day under its weekday.",
      tokens: {
        "--neutral-12": "Colors the day numbers and fills the selected day.",
        "--neutral-1": "Fills the calendar and colors the selected number.",
        "--neutral-11": "Colors the weekday headings and the month arrows at rest.",
      },
    };
  }
  if (entry.slug === "date-time-field") return {
    cases: [
      {
        title: "Date",
        note: "Use a date alone for a deadline that lasts all day. The browser displays the date in its own format.",
        props: { ...c.examples[0].props, id: "doc-due", label: "Due date" },
      },
      {
        title: "Time with limits",
        note: "Pickup runs from 9 AM through 5 PM. The field accepts both endpoints.",
        props: { id: "doc-pickup", label: "Pickup time (9 AM to 5 PM)", kind: "time", min: "09:00", max: "17:00", value: "09:30" },
      },
      {
        title: "Local date and time",
        note: "Name the time zone if the event takes place in another city. The app needs that detail to convert the appointment to an instant.",
        props: { id: "doc-tour", label: "Tour start (Chicago time)", kind: "datetime-local", value: "2027-03-01T09:30" },
      },
      {
        title: "Outside the delivery window",
        note: "March 8 falls after the last delivery date. Enter March 5 to clear the error, or clear the optional field.",
        props: { id: "doc-delivery", label: "Delivery date (March 1–5, 2027)", value: "2027-03-08", min: "2027-03-01", max: "2027-03-05" },
      },
    ],
    measure: "input",
    geometry: "The label sits two units above the field. Four units of padding on each side leave room for the value and the browser’s own controls.",
    tokens: fieldTokens,
  };
  if (entry.slug === "date-range") return {
    cases: [
      {
        title: "Hotel stay",
        note: "Changing check-in sets the earliest checkout date. The limits allow a same-day stay, so add a separate rule if you require an overnight stay.",
        props: { ...c.examples[0].props, id: "doc-stay" },
      },
      {
        title: "Open-ended report",
        note: "An empty end date leaves the start unrestricted. Enter an end date to set the latest possible start, then clear it to remove that limit.",
        props: { id: "doc-report", label: "Report dates", start: "2027-03-01" },
      },
      {
        title: "One-day event",
        note: "Both fields can hold the same date. Move the last day forward to extend the event.",
        props: { id: "doc-fair", label: "Book fair", startLabel: "First day", endLabel: "Last day", start: "2027-04-10", end: "2027-04-10" },
      },
      {
        title: "Dates out of order",
        note: "The return falls before the departure, so both fields are invalid. Change the return to March 6 or later to clear both errors.",
        props: { id: "doc-travel", label: "Round trip", startLabel: "Departure", endLabel: "Return", start: "2027-03-06", end: "2027-03-04" },
      },
    ],
    enhance: linkDates,
    measure: '[data-bind="start"]',
    geometry: "Each label sits two units above its field. Four units separate the two fields whether they stack on a phone or sit side by side on a wider screen.",
    tokens: fieldTokens,
  };
}
