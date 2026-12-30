// Draws the PNG icons from public/icon.svg. Run after changing the drawing: node pwa/icons.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const svg = await readFile(new URL('../public/icon.svg', import.meta.url), 'utf8');
const YELLOW = '#FFC61A';
// Android may crop a maskable icon to a circle, so its drawing is smaller, inside the safe area.
const ICONS = [['icon-180', 180, 1], ['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable', 512, 0.8]];

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage();
for (const [name, size, scale] of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>*{margin:0}body{background:${YELLOW};display:grid;place-items:center;height:100vh}svg{display:block;width:${size * scale}px;height:${size * scale}px}</style>${svg}`);
  await page.screenshot({ path: fileURLToPath(new URL(`../public/${name}.png`, import.meta.url)) });
}
await browser.close();
