// Generates the Mamba Mentality SVG mark and every PNG icon from src/logo.ts.
// Needs Google Chrome on the machine (used only to rasterize the SVG).
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { markSvg } from "../src/logo.ts";

const out = "public/icons";
const files = [
  // [name, size, options]
  ["icon-192.png", 192, { background: true, radius: 0, scale: 0.6 }],
  ["icon-512.png", 512, { background: true, radius: 0, scale: 0.6 }],
  ["apple-touch-icon.png", 180, { background: true, radius: 0, scale: 0.6 }],
  // Maskable: the mark stays inside the central 80% "safe zone".
  ["maskable-512.png", 512, { background: true, radius: 0, scale: 0.5 }],
];
writeFileSync(`${out}/mark.svg`, markSvg(512, { background: true, radius: 112, scale: 0.62 }));
writeFileSync(`${out}/mark-white.svg`, markSvg(512, { background: false, scale: 1 }));

const port = 9555;
const chrome = spawn("google-chrome", ["--headless=new","--no-sandbox","--disable-gpu","--hide-scrollbars",`--remote-debugging-port=${port}`,"--user-data-dir=/tmp/chrome-icons","about:blank"],{stdio:"ignore"});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets;
for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); break; } catch { await sleep(250); } }
const ws = new WebSocket(targets.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pending = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
for (const [name, size, opts] of files) {
  const svg = markSvg(size, opts);
  const html = `<!doctype html><body style="margin:0;background:#1D4ED8">${svg}</body>`;
  await send("Emulation.setDeviceMetricsOverride", { width: size, height: size, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url: "data:text/html;base64," + Buffer.from(html).toString("base64") });
  await sleep(500);
  const shot = await send("Page.captureScreenshot", { format: "png", clip: { x: 0, y: 0, width: size, height: size, scale: 1 } });
  writeFileSync(`${out}/${name}`, Buffer.from(shot.result.data, "base64"));
  console.log("wrote", name);
}
chrome.kill();
process.exit(0);
