// Membuat ikon PWA dari scripts/icon.svg menggunakan Playwright (Chromium).
// Jalankan: node scripts/generate-icons.mjs
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright"); // terpasang global
import { readFileSync, writeFileSync } from "node:fs";

const svg = readFileSync(new URL("./icon.svg", import.meta.url), "utf8");
const rounded = svg.replace('<rect width="512" height="512"', '<rect width="512" height="512" rx="112"');
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <path d="M136 268a120 120 0 0 1 240 0z" fill="#fff"/>
  <rect x="88" y="294" width="336" height="36" rx="18" fill="#fff"/>
  <rect x="168" y="364" width="176" height="36" rx="18" fill="#fff"/>
</svg>`;

const targets = [
  { file: "public/icons/icon-192.png", size: 192, svg: rounded },
  { file: "public/icons/icon-512.png", size: 512, svg: rounded },
  { file: "public/icons/maskable-512.png", size: 512, svg },
  { file: "public/icons/maskable-192.png", size: 192, svg },
  { file: "public/icons/badge-96.png", size: 96, svg: badge },
  { file: "src/app/apple-icon.png", size: 180, svg },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(
    `<html><body style="margin:0;background:transparent">${t.svg.replace("<svg ", `<svg width="${t.size}" height="${t.size}" `)}</body></html>`,
  );
  const buf = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: t.size, height: t.size } });
  writeFileSync(t.file, buf);
  console.log("wrote", t.file);
}
writeFileSync("src/app/icon.svg", rounded);
await browser.close();
