// Desenha um cartão de Open Graph (1200×630) com satori + resvg. Só roda no build (Node).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Resvg } from '@resvg/resvg-js';
import satori from 'satori';
import sharp from 'sharp';
import { THEMES } from '../design/themes';
import type { OgCard } from './og';
import { ogFontStack, ogFonts } from './ogFonts';

export const OG_WIDTH = 1200;
export const OG_HEIGHT = 630;

const { bg, surface, text, muted, primary } = THEMES['sg-cherry'];

/** Grão: pontos claros e escuros esparsos (determinísticos), leves o bastante para o PNG ficar abaixo de 120 KB. */
function grain(): string {
  let seed = 7;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  let dots = '';
  for (let i = 0; i < 900; i++) {
    const light = rnd() < 0.5;
    dots += `<rect x="${Math.floor(rnd() * OG_WIDTH)}" y="${Math.floor(rnd() * OG_HEIGHT)}" width="2" height="2" fill="${light ? '#fff' : '#000'}" fill-opacity="${(0.05 + rnd() * 0.06).toFixed(2)}"/>`;
  }
  return dots;
}

/** O fundo é igual em todos os cartões: desenhado uma vez (resvg) e reaproveitado. Os textos vêm por cima. */
let backdrop: Promise<Buffer> | undefined;
function background(): Promise<Buffer> {
  backdrop ??= Promise.resolve(
    new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}">` +
        `<defs><radialGradient id="g" gradientUnits="userSpaceOnUse" cx="${OG_WIDTH * 0.92}" cy="${OG_HEIGHT * 1.08}" r="${OG_WIDTH * 0.85}">` +
        `<stop offset="0" stop-color="${primary}"/><stop offset=".38" stop-color="${surface}"/><stop offset="1" stop-color="${bg}"/></radialGradient></defs>` +
        `<rect width="100%" height="100%" fill="${bg}"/><rect width="100%" height="100%" fill="url(#g)"/>` +
        `<rect width="24" height="${OG_HEIGHT}" fill="${primary}"/>${grain()}</svg>`,
      { font: { loadSystemFonts: false } },
    )
      .render()
      .asPng(),
  );
  return backdrop;
}

const svgUri = (svg: string) => `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

/** A silhueta de public/favicon.svg, sem o fundo e na cor do texto, para a assinatura do cartão. */
function guitar(): string {
  return svgUri(readFileSync(join(process.cwd(), 'public/favicon.svg'), 'utf8').replace(/<rect[^>]*\/>/, '').replaceAll(primary, text));
}

const PAD = { left: 96, top: 48, right: 72, bottom: 40 };
const INNER = OG_WIDTH - PAD.left - PAD.right;

type Node = { type: string; props: { style?: Record<string, unknown>; children?: unknown; [k: string]: unknown } };
const h = (type: string, style: Record<string, unknown>, children?: unknown, extra: Record<string, unknown> = {}): Node => ({
  type,
  props: { style: { display: 'flex', ...style }, children, ...extra },
});

/** Títulos longos encolhem para caber em até 2 linhas. */
export function titleSize(title: string): number {
  const n = [...title].length;
  return n <= 14 ? 150 : n <= 24 ? 116 : n <= 40 ? 92 : 72;
}

function tree(card: OgCard): Node {
  const meta = (card.meta ?? []).map((m) =>
    h('div', { border: `3px solid ${primary}`, borderRadius: 999, padding: '6px 24px', fontSize: 30, fontWeight: 600, color: text }, m),
  );
  return h(
    'div',
    {
      width: OG_WIDTH,
      height: OG_HEIGHT,
      position: 'relative',
      fontFamily: ogFontStack('IBM Plex Sans'),
    },
    [
      // satori mede a altura sem o preenchimento: o conteúdo vai numa caixa posicionada pelas bordas
      h('div', { position: 'absolute', left: PAD.left, top: PAD.top, width: INNER, height: OG_HEIGHT - PAD.top - PAD.bottom, flexDirection: 'column', justifyContent: 'space-between' }, [
        h('div', { flexDirection: 'column', width: INNER }, [
          h('div', { fontSize: 34, fontWeight: 600, letterSpacing: 6, textTransform: 'uppercase', color: muted }, card.eyebrow),
          h(
            'div',
            {
              marginTop: 14,
              width: INNER,
              fontFamily: ogFontStack('Big Shoulders Display'),
              fontWeight: 800,
              fontSize: titleSize(card.title),
              lineHeight: 1.02,
              color: text,
              maxHeight: 2 * titleSize(card.title) * 1.02,
              overflow: 'hidden',
            },
            card.title,
          ),
          ...(card.subtitle
            ? [h('div', { marginTop: 22, width: INNER, fontSize: 40, lineHeight: 1.3, color: muted, maxHeight: 2 * 40 * 1.3, overflow: 'hidden' }, card.subtitle)]
            : []),
          ...(meta.length ? [h('div', { marginTop: 26, gap: 16 }, meta)] : []),
        ]),
        h('div', { alignItems: 'center', justifyContent: 'space-between', width: INNER }, [
          h('div', { fontFamily: 'Big Shoulders Display', fontWeight: 800, fontSize: 52, letterSpacing: 3, color: text }, [
            'SHUT UP ',
            h('span', { color: primary, marginLeft: 8, marginRight: 8 }, '&'),
            ' PLAY',
          ]),
          h('img', { width: 120, height: 120 }, undefined, { src: guitar(), width: 120, height: 120 }),
        ]),
      ]),
    ],
  );
}

export async function renderOgPng(card: OgCard): Promise<Buffer> {
  const svg = await satori(tree(card) as never, { width: OG_WIDTH, height: OG_HEIGHT, fonts: await ogFonts() });
  const text = new Resvg(svg, { fitTo: { mode: 'width', value: OG_WIDTH }, font: { loadSystemFonts: false } }).render().asPng();
  // o degradê e o grão engordam o PNG de 32 bits; com paleta de 256 cores cabe nos 120 KB
  return sharp(await background())
    .composite([{ input: text }])
    .png({ palette: true, colours: 256, dither: 0.6, compressionLevel: 9 }).toBuffer();
}
