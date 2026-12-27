// Drives headless Chrome in real time over the DevTools protocol (Node 22, for the
// built-in WebSocket), for what --virtual-time-budget can't do: animation loops.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");
const { findChrome } = require("./chrome");

// Calls fn(send) with a page of its own, then closes the browser. The GPU stays on, so WebGL works.
async function withPage(fn) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "chrome-"));
  const proc = spawn(findChrome(), ["--headless=new", "--hide-scrollbars", "--mute-audio", "--no-first-run",
    "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  try {
    const port = await new Promise((resolve, reject) => {
      let log = "";
      proc.stderr.on("data", (d) => {
        const m = (log += d).match(/ws:\/\/127\.0\.0\.1:(\d+)/);
        if (m) resolve(m[1]);
      });
      proc.on("exit", () => reject(new Error("Chrome closed: " + log)));
    });
    const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
    const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    const pending = new Map();
    let id = 0;
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (!pending.has(m.id)) return;
      const [resolve, reject] = pending.get(m.id);
      pending.delete(m.id);
      m.error ? reject(new Error(m.error.message)) : resolve(m.result);
    };
    const send = (method, params = {}) => new Promise((resolve, reject) => {
      pending.set(++id, [resolve, reject]);
      ws.send(JSON.stringify({ id, method, params }));
    });
    return await fn(send);
  } finally {
    const gone = new Promise((r) => proc.once("exit", r));
    proc.kill();
    await gone;
    fs.rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

module.exports = { withPage, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) };
