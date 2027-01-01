// These edits apply to the HTML examples. Each catalog block has its own tree.
export const blockGuidance = {
  "hero": {
    task: "Give visitors one clear way to start a trial.",
    adapt: "Change “Get started” to “Start free trial” and remove the entire Read the docs button, including its book icon.",
    result: "A single Start free trial button sits centered under the introduction.",
  },
  "feature-section": {
    task: "Show readers how to use their own fonts.",
    adapt: "Change “Fluid type” to “Custom fonts” and replace its description with “Set the body font once to use it across the site.” Keep the letter icon.",
    result: "Custom fonts appears after Light and dark, with the letter icon above the new description.",
    behavior: "CSS arranges the three features in one, two or three columns as the viewport widens. The grid needs no JavaScript.",
  },
  "stats-band": {
    task: "Tell readers what period the change in active teams covers.",
    adapt: "Under Active teams, replace “8%” with “8% since last month”. Keep the upward arrow.",
    result: "The comparison period appears beside the arrow below 1,284. The other three figures keep their original labels.",
    behavior: "The values and arrows come from the HTML. Your app calculates each change and updates its text, direction and color together.",
  },
  "testimonials": {
    task: "Replace a sample testimonial with a quote you have permission to publish.",
    adapt: "Replace the first blockquote’s text. In the same figure, change GH, Grace Hopper and “Engineer, Northwind” to the speaker’s initials, name and role.",
    result: "The new initials and attribution stay with the first quote when the two cards stack on a narrow screen.",
    behavior: "CSS stacks the figures on small screens and places them side by side on wider screens. Both quotes are visible without JavaScript.",
  },
  "call-to-action": {
    task: "Offer a weekly digest below the main Get started button.",
    adapt: "Change “Release notes by email” to “Weekly digest” and replace the line below it with “Get one email every Friday.”",
    result: "The Friday schedule appears above the email field. Get started stays in the separate banner.",
    behavior: "The browser checks nonempty addresses. The unnamed field is omitted on submit. Add a name and connect the form to your mailing list. Give Get started its own action.",
  },
  "pricing-section": {
    task: "Show visitors how many projects the free plan includes before they choose a plan.",
    adapt: "Change the first FAQ summary to “How many projects can I start for free?” and its answer to “Starter includes 3 projects.” Keep the open attribute on that details element.",
    result: "The answer is visible below the plans when the page loads. The limit matches the Starter card.",
    behavior: "The browser opens and closes each answer independently. Connect the plan buttons to checkout and give Talk to us and Ask us real destinations.",
  },
  "site-footer": {
    task: "Help visitors find the service status page from the footer.",
    adapt: "Under Help, change “Status” to “System status” and replace that link’s # with the URL of your status page.",
    result: "System status appears between Support and Contact and links to the status page.",
    behavior: "Links follow their href without JavaScript. Replace the remaining # placeholders and update the copyright year when you publish.",
  },
  "app-shell": {
    task: "Rename Team to People in both versions of the workspace navigation.",
    adapt: "Change the Team link’s text and data-value to “People” in the sidebar. In the Menu popover, change the Team button’s text and data-action to “People” too.",
    result: "People appears between Projects and Settings in the wide sidebar. Narrow the shell and open Menu to find it in the same position.",
    behavior: "CSS switches the navigation layout. The browser opens the Menu and Account popovers. In chat, Tab enters the message toolbar once. Use the arrow keys to move between actions. Your app handles navigation, menu keyboard controls and page actions, reveals Send and submits messages.",
  },
  "dashboard": {
    task: "Show a paid invoice without changing the monthly totals.",
    adapt: "Set aria-pressed to false on All and true on Paid. Keep only invoice 1042 in the table body and change the count to “Showing 1 of 3 invoices”.",
    result: "Paid is selected and the only row shows Northwind for €1,200. The Invoices card still shows 126 for March.",
    behavior: "Your app supplies invoice statuses, connects Export to a download and opens the full list.",
  },
};
