// Gera src/assets/guitarras/*.svg (a home) e docs/guitarras.html (a prévia). Uso: node scripts/guitarras/gerar.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { montar, contorno } from './base.mjs';
import { TEMAS } from './temas.mjs';

const raiz = new URL('../../', import.meta.url);
const prontas = [];
let comandos;
for (const id of Object.keys(TEMAS)) {
  const fonte = new URL(`./${id}.mjs`, import.meta.url);
  if (!existsSync(fonte)) continue;
  const g = (await import(fonte)).default;
  const assinatura = [g.corpo, g.cabeca].map((p) => contorno(p).replace(/[^A-Z]/g, '')).join('|');
  comandos ??= assinatura;
  if (assinatura !== comandos) throw new Error(`${id}: contorno com comandos diferentes (${assinatura})`);
  const svg = montar(g);
  writeFileSync(new URL(`src/assets/guitarras/${id}.svg`, raiz), svg);
  prontas.push([id, svg, g.rotulo]);
  console.log(`${id}.svg ${(svg.length / 1024).toFixed(1)} KB`);
}

const fonte = (familia, peso, arquivo) =>
  `@font-face{font-family:"${familia}";font-weight:${peso};src:url(data:font/woff2;base64,${readFileSync(new URL(`./fontes/${arquivo}`, import.meta.url)).toString('base64')}) format("woff2")}`;
const temas = prontas
  .map(([id]) => {
    const t = TEMAS[id];
    const vars = ['bg', 'surface', 'text', 'muted', 'primary', 'on', 'luz'].map((k) => `--${k}:${t[k]}`).join(';');
    return `  [data-tema="${id}"]{${vars};--corda:${t.tipo === 'escuro' ? '#fff' : t.primary};color-scheme:${t.tipo === 'escuro' ? 'dark' : 'light'}}`;
  })
  .join('\n');
const partes = {
  '/*FONTE*/': [fonte('Big Shoulders Display', 800, 'big-shoulders-display-latin-800-normal.woff2'), fonte('IBM Plex Sans', 600, 'ibm-plex-sans-latin-600-normal.woff2')].join('\n'),
  '/*TEMAS*/': temas,
  '<!--FILA-->': prontas
    .map(([id, , rotulo]) => `  <figure data-tema="${id}"><img src="../src/assets/guitarras/${id}.svg" alt="${rotulo}"><figcaption>${TEMAS[id].nome}</figcaption></figure>`)
    .join('\n'),
  '<!--SVGS-->': prontas.map(([id, svg]) => `<script type="text/plain" id="svg-${id}">${svg.trim()}</script>`).join('\n'),
  '/*IDS*/[]': JSON.stringify(prontas.map(([id]) => id)),
  '/*NOMES*/{}': JSON.stringify(Object.fromEntries(prontas.map(([id]) => [id, TEMAS[id].nome]))),
};
let html = readFileSync(new URL('./previa.template.html', import.meta.url), 'utf8');
for (const [marca, valor] of Object.entries(partes)) html = html.replace(marca, () => valor);
writeFileSync(new URL('docs/guitarras.html', raiz), html);
console.log(`docs/guitarras.html ${(html.length / 1024).toFixed(0)} KB`);
