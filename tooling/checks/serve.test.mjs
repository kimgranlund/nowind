import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { createInterface } from "node:readline";

test("Docs audio and video support full responses, HEAD and seeking", { timeout: 15000 }, async t => {
  const server = spawn(process.execPath, ["apps/playground/serve.mjs", "0"], { stdio: ["ignore", "pipe", "inherit"] });
  t.after(() => server.kill());
  const lines = createInterface({ input: server.stdout });
  const { value } = await lines[Symbol.asyncIterator]().next();
  const port = value.match(/localhost:(\d+)/)[1];
  for (const [name, type] of [["knock.wav", "audio/wav"], ["sunrise.webm", "video/webm"]]) {
    const file = readFileSync("apps/docs/shared/media/" + name);
    const url = "http://127.0.0.1:" + port + "/site/shared/media/" + name;
    async function check(options, status, body, range = null) {
      const response = await fetch(url, options);
      assert.equal(response.status, status, name);
      assert.equal(response.headers.get("content-type"), type);
      assert.equal(response.headers.get("accept-ranges"), "bytes");
      assert.equal(response.headers.get("content-range"), range);
      assert.equal(response.headers.get("content-length"), String(body.length));
      assert.deepEqual(Buffer.from(await response.arrayBuffer()), options.method === "HEAD" ? Buffer.alloc(0) : body);
    }
    await check({}, 200, file);
    await check({ method: "HEAD" }, 200, file);
    const n = file.length;
    for (const [span, start, last] of [["8-15", 8, 15], ["10-", 10, n - 1], ["-16", n - 16, n - 1], ["9-" + n, 9, n - 1]]) {
      await check({ headers: { Range: "bytes=" + span } }, 206, file.subarray(start, last + 1), `bytes ${start}-${last}/${n}`);
    }
    await check({ headers: { Range: "bytes=" + n + "-" } }, 416, Buffer.alloc(0), "bytes */" + n);
    await check({ headers: { Range: "bytes=1-2,4-5" } }, 200, file);
    await check({ headers: { Range: "bytes=8-4" } }, 200, file);
    await check({ headers: { Range: "bytes=1-2", "If-Range": '"old"' } }, 200, file);
  }
});
