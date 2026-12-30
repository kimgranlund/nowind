// The preview records a choice in the card only. An app must enforce permissions itself.
function answerRequest(root) {
  const answers = { allow: "Allowed once", deny: "Denied", always: "Always allow selected" };
  for (const button of root.querySelectorAll("button[data-action]")) {
    button.addEventListener("click", () => {
      const answer = document.createElement("p");
      answer.setAttribute("role", "status");
      answer.className = "text-sm fg-neutral-11";
      answer.tabIndex = -1;
      answer.textContent = answers[button.dataset.action];
      button.parentElement.replaceWith(answer);
      answer.focus();
    });
  }
}

export function activity(c, entry) {
  if (entry.slug === "trace") return {
    measure: "summary",
    geometry: "The diagram measures the first visible row. A square at each end holds the state mark and the arrow. A step label can wrap between them while its status stays on one line.",
    tokens: {
      "--neutral-7": "Draws the solid line after a completed step.",
      "--accent-1-3": "Fills the running step’s circle.",
      "--success-11": "Colors the check mark on a completed step.",
      "--danger-11": "Colors the cross and status of a failed step.",
    },
    cases: [
      {
        title: "Build in progress",
        note: "The running step starts open. Tab to another step and press Enter or Space to inspect it. The steps show a snapshot of a build and stay at the same stage.",
        props: {
          items: [
            { label: "Read settings", state: "done", status: "0.2 s", detail: "Found three page templates." },
            { label: "Build pages", state: "running", status: "Running", detail: "Wrote 8 of 12 pages." },
            { label: "Check links", state: "waiting", status: "Waiting", detail: "Starts after all pages are ready." },
          ],
        },
      },
      {
        title: "Finished build",
        note: "Fold a finished run into one line. Open the summary to compare step times, then open a step to see its results.",
        props: {
          summary: "Built 12 pages", time: "3.7 s",
          items: [
            { label: "Build pages", state: "done", status: "2.3 s", detail: "Wrote 12 pages from three templates." },
            { label: "Check links", state: "done", status: "1.4 s", detail: "Checked 42 links.\nAll destinations found." },
          ],
        },
      },
      {
        title: "Failed check",
        note: "A failed step opens the summary automatically. Open Check links to find the broken link and the page that contains it.",
        props: {
          summary: "Check failed", time: "3.5 s",
          items: [
            { label: "Build pages", state: "done", status: "2.3 s", detail: "Wrote 12 pages from three templates." },
            { label: "Check links", state: "failed", status: "Failed", detail: "The guide links to /help.\nNo page exists at that address." },
          ],
        },
      },
    ],
  };
  if (entry.slug === "approval") return {
    panel: true,
    measure: "section",
    geometry: "The diagram measures the whole card. Six spacing units surround the request. Four units separate the description, the exact change and the decision. The buttons wrap when the row runs out of room.",
    tokens: {
      "--neutral-2": "Fills the block that shows the command or path.",
      "--warning-7": "Outlines a request to change files.",
      "--danger-9": "Fills the Delete button for an irreversible change.",
      "--success-11": "Colors the check mark on an allowed request.",
    },
    cases: [
      {
        title: "Permission granted",
        note: "Keep the decision with the original request. This card shows a recorded answer. Choose a pending request to try the buttons.",
        props: {
          title: "Run the build?", body: "The build replaces the files in the output folder.",
          detail: "npm run build", icon: "terminal", tone: "warning", state: "allowed", note: "by Ana at 10:32",
        },
      },
      {
        title: "Pending command",
        note: "Tab to a choice and press Enter or Space. The example replaces the buttons with your choice. It runs no command and saves no permission.",
        props: {
          title: "Run the build?", body: "The build replaces the files in the output folder. Always allow applies only to this command in this project.",
          detail: "npm run build", icon: "terminal", tone: "warning", always: true,
        },
        enhance: answerRequest,
        a2ui: false,
      },
      {
        title: "Pending deletion",
        note: "Name the irreversible action on the button and ask each time. Try Delete or Deny to change the card. No file changes.",
        props: {
          title: "Delete the draft?", body: "This is the only copy. You can’t recover it after deletion.",
          detail: "drafts/intro.md", icon: "trash", tone: "danger", allowLabel: "Delete",
        },
        enhance: answerRequest,
        a2ui: false,
      },
      {
        title: "Permission denied",
        note: "Keep the file list visible so the reader can see exactly which request was denied.",
        props: c.examples.find(item => item.id === "answered").props,
      },
    ],
  };
  if (entry.slug === "tool-call") return {
    panel: true,
    measure: "summary",
    geometry: "The diagram measures the summary row. The tool icon and arrow each occupy a square as tall as the row. The target shortens first so the tool name and status stay visible.",
    tokens: {
      "--neutral-6": "Outlines the call.",
      "--accent-1-11": "Colors the spinner and Running label.",
      "--danger-11": "Colors the failure status and error message.",
      "--warning-11": "Colors the hand icon and Waiting label.",
    },
    cases: [
      {
        title: "Completed call",
        note: "Keep a successful call compact by showing its duration. Focus the row and press Enter or Space to compare the input with the result.",
        props: { name: "read", target: "theme.css", icon: "file-text", status: "0.04 s", input: '{ "path": "theme.css" }', output: "412 lines, 9.8 KB" },
      },
      {
        title: "Failed call",
        note: "Start with the error visible. Setting the state to failed changes the output heading to Error. The example shows a saved test result.",
        props: { name: "test", target: "npm test", icon: "terminal", state: "failed", input: '{ "command": "npm test" }', output: "Expected 12 pages.\nFound 11.", open: true },
      },
      {
        title: "Running call",
        note: "Show the query while the result is pending. The spinner illustrates the running state. This example sends no search and stays in that state.",
        props: { name: "find", target: "site search", icon: "magnifying-glass", state: "running", input: '{ "query": "type scale" }' },
      },
      {
        title: "Waiting for permission",
        note: "Open the row to inspect the proposed change. The waiting state shows a paused call. Use Approval to ask for a decision.",
        props: { name: "save", target: "intro.md", icon: "pencil-simple", state: "waiting", input: '{ "path": "intro.md", "text": "Welcome" }' },
      },
    ],
  };
}
