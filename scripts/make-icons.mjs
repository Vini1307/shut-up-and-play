// Gera os ícones do aplicativo em public/icones/: o "&" do logotipo nas cores do tema padrão.
// Provisórios. Usa o Chromium do Playwright: `node scripts/make-icons.mjs` (Node 24).
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { THEMES } from '../src/design/themes.ts';

const root = new URL('../', import.meta.url);
const font = readFileSync(
  new URL('node_modules/@fontsource/big-shoulders-display/files/big-shoulders-display-latin-800-normal.woff2', root),
).toString('base64');
const { bg, primary, onPrimary } = THEMES['sg-cherry'];

/** `disc`: diâmetro do círculo, em % do lado. No maskable a cor vai até a borda e o "&" cabe na zona segura (80%). */
const ICONS = [
  { file: 'icone-192.png', size: 192, disc: 84, round: true },
  { file: 'icone-512.png', size: 512, disc: 84, round: true },
  { file: 'icone-maskable-512.png', size: 512, disc: 150, round: false },
  { file: 'apple-touch-icon.png', size: 180, disc: 84, round: false },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, disc, round } of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>
    @font-face { font-family: W; font-weight: 800; src: url(data:font/woff2;base64,${font}); }
    body { margin: 0; }
    div { position: relative; width: ${size}px; height: ${size}px; overflow: hidden; background: ${bg}; border-radius: ${round ? 20 : 0}%; }
    i { position: absolute; inset: ${(100 - disc) / 2}%; border-radius: 50%; background: ${primary}; }
    b { position: absolute; inset: 0; display: grid; place-items: center; font: 800 ${size * 0.6}px/1 W; color: ${onPrimary}; }
  </style><div><i></i><b>&amp;</b></div>`);
  await page.evaluate(() => document.fonts.load('800 10px W', '&'));
  await page.screenshot({ path: new URL(`public/icones/${file}`, root).pathname, omitBackground: true });
}
await browser.close();
