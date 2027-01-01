// Run after the build. NOWIND_CHROME can point to a local Chrome or chrome-headless-shell.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { browser } from "./chrome.mjs";

async function exercise(send, index) {
  async function run(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    assert.ifError(exceptionDetails?.exception?.description);
    return result.value;
  }
  async function press(key, windowsVirtualKeyCode, modifiers = 0) {
    for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, windowsVirtualKeyCode, modifiers });
  }
  assert.ok(await run(`(() => {
    const launchers = document.querySelectorAll('[aria-label="Open chat"]');
    const launcher = launchers[${index}];
    const panel = launcher.popoverTargetElement;
    const trigger = panel.querySelector('form [aria-haspopup=listbox]');
    const list = trigger.popoverTargetElement;
    const picker = window.picker = { panel, trigger, list, fast: list.querySelector('[data-value="Fast model"]'),
      draft: panel.querySelector("form textarea"), open: el => el.matches(":popover-open"), escapes: 0 };
    panel.addEventListener("keydown", event => {
      if (event.key === "Escape") picker.escapes++;
    });
    launcher.click();
    return launchers.length === 2 && panel !== launchers[1 - ${index}].popoverTargetElement &&
      panel.contains(list) && trigger.textContent.trim() === "Balanced model" &&
      getComputedStyle(launcher).display === "flex" && panel.matches(":popover-open");
  })()`), "styled chat " + (index + 1) + " has its own model picker");
  const check = expression => run(`(({ panel, trigger, list, fast, draft, open, escapes }) => (${expression}))(window.picker)`);
  async function openList() {
    await check(`new Promise(resolve => {
      list.addEventListener("toggle", () => resolve(), { once: true });
      trigger.focus();
      trigger.click();
    })`);
    assert.ok(await check("open(panel) && open(list) && document.activeElement === list.querySelector('[role=option][aria-selected=true]')"), "focus selected model");
  }
  for (const from of ["option", "trigger"]) {
    await openList();
    if (from === "trigger") {
      await check("trigger.focus()");
      assert.ok(await check("open(list) && document.activeElement === trigger"), "trigger can regain focus with the list open");
    }
    await press("Tab", 9, 8); // Shift+Tab
    assert.ok(await check("open(panel) && !open(list) && document.activeElement === draft"),
      "Shift+Tab from " + from + " exits to the draft");
  }
  await openList();
  const { x, y } = await check(`(() => {
    fast.scrollIntoView();
    const r = fast.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  }
  assert.ok(await check(`!open(list) && open(panel) && document.activeElement === trigger &&
    trigger.textContent.trim() === "Fast model" && list.querySelector('[aria-selected=true]') === fast`), "click selects and returns focus");
  await openList();
  await press("Escape", 27);
  assert.ok(await check("!escapes && !open(list) && open(panel) && document.activeElement === trigger"), "first Escape stays in the list and closes only it");
  await press("Escape", 27);
  assert.ok(await check("escapes === 1 && !open(panel)"), "second Escape reaches and closes the floating chat");
}

test("Floating agent session selects a model and closes its popovers in order", async () => {
  const md = readFileSync("apps/docs/docs/p-floating-agent-session.md", "utf8");
  const body = md.match(/<body>([\s\S]*?)<\/body>/)?.[1];
  const second = md.match(/### Second instance[\s\S]*?```html\n([\s\S]*?)\n```/)?.[1];
  assert.ok(body && second, "missing floating chat examples");
  const css = readFileSync("packages/core/dist/nowind.min.css", "utf8");
  const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'";
  await browser(`<!doctype html><meta http-equiv="Content-Security-Policy" content="${policy}"><style>${css}</style><body>${body}${second}</body>`, async (send) => {
    for (const index of [0, 1]) await exercise(send, index);
  });
});
