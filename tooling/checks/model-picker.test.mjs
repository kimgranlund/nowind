// Run after the build. NOWIND_CHROME can point to a local Chrome or chrome-headless-shell.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// DevTools pipe messages end in NUL. Read replies in order, skipping unsolicited events.
async function* replies(pipe) {
  let buffer = "";
  for await (const chunk of pipe.setEncoding("utf8")) {
    const messages = (buffer + chunk).split("\0");
    buffer = messages.pop();
    for (const message of messages) yield JSON.parse(message);
  }
}

test("Floating agent session selects a model and closes its popovers in order", async t => {
  // Load the published example body, leaving its CDN stylesheets in the head.
  const md = readFileSync("apps/docs/docs/p-floating-agent-session.md", "utf8");
  const body = md.match(/<body>[\s\S]*?<\/body>/)?.[0];
  assert.ok(body, "missing complete floating chat example");
  const profile = mkdtempSync(join(tmpdir(), "nowind-picker-"));
  const chrome = spawn(process.env.NOWIND_CHROME || "google-chrome", [
    "--headless", "--remote-debugging-pipe", "--no-first-run", "--disable-background-networking",
    "--user-data-dir=" + profile, "about:blank",
  ], { stdio: ["ignore", "ignore", "ignore", "pipe", "pipe"], timeout: 20000, killSignal: "SIGKILL" });
  t.after(async () => {
    if (chrome.kill()) await once(chrome, "exit");
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  });
  await once(chrome, "spawn");
  // Close both channels on a browser crash or timeout as well as normal teardown.
  chrome.once("exit", () => {
    chrome.stdio[3].destroy();
    chrome.stdio[4].destroy();
  });
  const responses = replies(chrome.stdio[4]);
  let sessionId, id = 0;
  async function send(method, params) {
    chrome.stdio[3].write(JSON.stringify({ id: ++id, sessionId, method, params }) + "\0");
    for (;;) {
      const { value } = await responses.next();
      assert.ok(value, "Chrome closed before answering " + method);
      if (value.id !== id) continue;
      assert.ifError(value.error);
      return value.result;
    }
  }
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
  const { frameTree } = await send("Page.getFrameTree");
  await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html: `<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';script-src 'unsafe-inline'">` + body });

  async function run(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    assert.ifError(exceptionDetails?.exception?.description);
    return result.value;
  }
  async function press(key, windowsVirtualKeyCode, modifiers = 0) {
    for (const type of ["rawKeyDown", "keyUp"]) await send("Input.dispatchKeyEvent", { type, key, windowsVirtualKeyCode, modifiers });
  }
  await run(`
    const launcher = document.querySelector('[aria-label="Open chat"]');
    const trigger = document.querySelector('form [aria-haspopup=listbox]');
    const fast = document.querySelector('[data-value="Fast model"]');
    const list = trigger.popoverTargetElement;
    const panel = launcher.popoverTargetElement;
    const open = el => el.matches(":popover-open");
    launcher.click();
  `);
  async function openList() {
    await run(`new Promise(resolve => {
      list.addEventListener("toggle", () => resolve(), { once: true });
      trigger.focus();
      trigger.click();
    })`);
    assert.ok(await run("open(panel) && open(list) && document.activeElement.matches('[role=option][aria-selected=true]')"), "focus selected model");
  }
  for (const from of ["option", "trigger"]) {
    await openList();
    if (from === "trigger") {
      await run("trigger.focus()");
      assert.ok(await run("open(list) && document.activeElement === trigger"), "trigger can regain focus with the list open");
    }
    await press("Tab", 9, 8); // Shift+Tab
    assert.ok(await run("open(panel) && !open(list) && document.activeElement === document.querySelector('form textarea')"),
      "Shift+Tab from " + from + " exits to the draft");
  }
  await openList();
  const { x, y } = await run(`(() => {
    fast.scrollIntoView();
    const r = fast.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  })()`);
  for (const type of ["mousePressed", "mouseReleased"]) {
    await send("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount: 1 });
  }
  assert.ok(await run(`!open(list) && open(panel) && document.activeElement === trigger &&
    trigger.textContent.trim() === "Fast model" && list.querySelector('[aria-selected=true]').dataset.value === "Fast model"`), "click selects and returns focus");
  await openList();
  await press("Escape", 27);
  assert.ok(await run("!open(list) && open(panel) && document.activeElement === trigger"), "first Escape closes only the model list");
  await press("Escape", 27);
  assert.ok(await run("!open(panel)"), "second Escape closes the floating chat");
});
