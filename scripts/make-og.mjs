// Photographs the link-preview cards on /og-card/ (site fonts and logo) to
// public/og.jpg and public/og/<slug>.jpg. JPEG, 1200 x 630: WhatsApp, LinkedIn
// and X all show these reliably. Run after `npm run build`:  npm run og
import { createRequire } from "node:module";
import { createServer } from "node:http";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
const require = createRequire(import.meta.url);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  console.error("Playwright is needed once to make the previews: npm i -D playwright && npx playwright install chromium");
  process.exit(1);
}

const root = path.resolve("out");
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
const server = createServer(async (req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p.endsWith("/")) p += "index.html";
  try {
    const f = await readFile(path.join(root, p));
    res.writeHead(200, { "Content-Type": types[path.extname(p)] ?? "application/octet-stream" });
    res.end(f);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(4198);

await mkdir("public/og", { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1400, height: 900 }, deviceScaleFactor: 2 });
await page.goto("http://localhost:4198/og-card/", { waitUntil: "networkidle" });
await page.addStyleTag({ content: "header.header,.fab,.skip,.intro{display:none!important}" });
await page.evaluate(async () => {
  await document.fonts.ready;
  await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => { i.onload = i.onerror = r; }))));
});
const cards = await page.$$("[data-og]");
for (const c of cards) {
  const out = path.join("public", await c.getAttribute("data-og"));
  // drawn at twice the size, then reduced: crisper lettering. 4:4:4 keeps coloured edges sharp.
  const big = await c.screenshot({ type: "png" });
  await sharp(big).resize(1200, 630).sharpen({ sigma: 0.5 }).jpeg({ quality: 90, chromaSubsampling: "4:4:4", mozjpeg: true }).toFile(out);
}
await browser.close();
server.close();
console.log(`${cards.length} preview images → public/og.jpg and public/og/`);
