// Writes public/tiles/<name>.webp, the still a home tile shows until it is hovered,
// from each design's ?preview. Usage: node scripts/covers.js [name...] [--wait=ms]
const fs = require("fs");
const path = require("path");
const { serve } = require("./chrome");
const { withPage, sleep } = require("./cdp");

const root = path.join(__dirname, "..", "public");
const args = process.argv.slice(2);
const wait = Number((args.find((a) => a.startsWith("--wait=")) || "").slice(7)) || 6000;
const names = args.filter((a) => !a.startsWith("--"));
const all = fs.readdirSync(path.join(root, "designs"), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);

(async () => {
  const server = await serve(root);
  const out = path.join(root, "tiles");
  fs.mkdirSync(out, { recursive: true });
  try {
    for (const name of names.length ? names : all) {
      await withPage(async (send) => {
        // the preview draws its canvases at a quarter of the pixel ratio: 2x here gives 1:1 pixels in the 960x600 still
        await send("Emulation.setDeviceMetricsOverride", { width: 1920, height: 1200, deviceScaleFactor: 2, mobile: false });
        await send("Page.navigate", { url: `http://127.0.0.1:${server.address().port}/designs/${name}/index.html?preview&tema=chiaro` });
        await sleep(wait);
        const { data } = await send("Page.captureScreenshot", { format: "webp", quality: 80, clip: { x: 0, y: 0, width: 1920, height: 1200, scale: 0.25 } });
        fs.writeFileSync(path.join(out, `${name}.webp`), Buffer.from(data, "base64"));
        console.log(name);
      });
    }
  } finally {
    server.close();
  }
})();
