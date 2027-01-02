import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { mkdtempSync, rmSync } from "node:fs";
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

export async function browser(html, run) {
  const profile = mkdtempSync(join(tmpdir(), "nowind-chrome-"));
  const chrome = spawn(process.env.NOWIND_CHROME || "google-chrome", [
    "--headless", "--remote-debugging-pipe", "--no-first-run", "--disable-background-networking",
    "--user-data-dir=" + profile, "about:blank",
  ], { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"] });
  const [, , stderr, input, output] = chrome.stdio;
  let log = "", sessionId, id = 0;
  stderr?.setEncoding("utf8").on("data", chunk => { log = (log + chunk).slice(-500); });
  const closed = new Promise(resolve => chrome.once("close", resolve));
  // Bound each wait and stay below the enclosing unit suite's two-minute limit.
  const deadline = Date.now() + 80000;
  const responses = replies(output);
  input?.on("error", error => output.destroy(error));
  async function send(method, params) {
    const limit = Math.min(id ? 15000 : 45000, deadline - Date.now());
    if (limit <= 0) throw new Error("Chrome exceeded 80 seconds before " + method);
    const timer = setTimeout(() => output.destroy(new Error("no reply in " + limit + " ms")), limit);
    try {
      input.write(JSON.stringify({ id: ++id, sessionId, method, params }) + "\0");
      for (;;) {
        const { value } = await responses.next();
        if (!value) throw new Error("DevTools pipe closed");
        if (value.id !== id) continue;
        assert.ifError(value.error);
        return value.result;
      }
    } catch (cause) {
      // A closed pipe can precede the child exit and the last stderr chunk.
      if (output.destroyed) await Promise.race([closed, delay(250)]);
      const status = chrome.signalCode ?? (chrome.exitCode === null ? "running" : "exit " + chrome.exitCode);
      throw new Error(`Chrome ${method} (${status}): ${cause.message}. ${log.trim().slice(-160)}`, { cause });
    } finally {
      clearTimeout(timer);
    }
  }

  try {
    await once(chrome, "spawn");
    const { targetId } = await send("Target.createTarget", { url: "about:blank" });
    ({ sessionId } = await send("Target.attachToTarget", { targetId, flatten: true }));
    await send("Page.bringToFront");
    const { frameTree } = await send("Page.getFrameTree");
    await send("Page.setDocumentContent", { frameId: frameTree.frame.id, html });
    return await run(send);
  } finally {
    // Let the reader drain a real exit. Destroying it in the exit handler
    // used to replace a timeout with ERR_STREAM_PREMATURE_CLOSE.
    if (chrome.pid && chrome.exitCode === null && !chrome.signalCode) chrome.kill("SIGKILL");
    input?.destroy();
    output?.destroy();
    stderr?.destroy();
    await closed;
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}
