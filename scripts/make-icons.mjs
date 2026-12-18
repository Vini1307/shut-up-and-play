// Gera o favicon (public/favicon.svg) e os ícones do aplicativo (public/icones/): a silhueta da SG,
// em vinho sobre preto, desenhada a partir do contorno de src/assets/guitarras/sg-cherry.svg
// (desenho original, sem logotipo). Usa o Chromium do Playwright: `node scripts/make-icons.mjs` (Node 24).
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { THEMES } from '../src/design/themes.ts';

const root = new URL('../', import.meta.url);
const { primary } = THEMES['sg-cherry'];
const sg = readFileSync(new URL('src/assets/guitarras/sg-cherry.svg', root), 'utf8');
const body = sg.match(/<path id="contorno" [^>]*\bd="([^"]+)"/)?.[1];
if (!body) throw new Error('sg-cherry.svg: sem o contorno #contorno');
// o braço é um trapézio curto saindo do corpo; sem a cabeça, que viraria ruído a 16 px
const neck = 'M212 400H268L272 585H208Z';

// Medido no contorno inclinado em 30° com escala .1 num quadrado de 64: o desenho ocupa 33,2 × 44,1,
// centrado em (-12,62; 68,09), e o ponto mais longe do centro fica a 25,44 (a zona segura do maskable é 25,6).
const TILT = 30;
const CENTER = [-12.62, 68.09];

/** SVG quadrado de 64×64. `k` = tamanho do desenho (1 = o que cabe na zona segura do maskable); `rx` = canto do fundo. */
export function iconSvg({ k, rx }) {
  const x = 32 - CENTER[0] * k;
  const y = 32 - CENTER[1] * k;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">` +
    `<rect width="64" height="64" rx="${rx}" fill="#000"/>` +
    `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${TILT}) scale(${(0.1 * k).toFixed(3)})" fill="${primary}">` +
    `<path d="${body}"/><path d="${neck}"/></g></svg>\n`
  );
}

const FAVICON = { k: 1.2, rx: 12 };
/** `k` e `rx` por arquivo. O maskable vai até a borda e o desenho cabe nos 80% centrais. */
const ICONS = [
  { file: 'icone-192.png', size: 192, k: 1.15, rx: 12.8 },
  { file: 'icone-512.png', size: 512, k: 1.15, rx: 12.8 },
  { file: 'icone-maskable-512.png', size: 512, k: 0.98, rx: 0 },
  { file: 'apple-touch-icon.png', size: 180, k: 1.15, rx: 0 },
];

writeFileSync(new URL('public/favicon.svg', root), iconSvg(FAVICON));

const browser = await chromium.launch();
const page = await browser.newPage();
for (const { file, size, k, rx } of ICONS) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0">${iconSvg({ k, rx }).replace('<svg ', `<svg width="${size}" height="${size}" `)}`);
  await page.screenshot({ path: new URL(`public/icones/${file}`, root).pathname, omitBackground: true });
}
await browser.close();
