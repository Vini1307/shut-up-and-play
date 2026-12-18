// Fontes do cartão de Open Graph, lidas dos pacotes @fontsource. O satori só aceita .woff e .ttf
// (não .woff2). Só roda no build (Node).
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export type SatoriFont = { name: string; data: Buffer; weight: 400 | 600 | 800; style: 'normal' };

const files = (pkg: string) => join(process.cwd(), 'node_modules/@fontsource', pkg, 'files');

let cache: SatoriFont[] | undefined;

const jpSlices = (): string[] =>
  readdirSync(files('noto-sans-jp'))
    .map((f) => /^noto-sans-jp-(\w+)-400-normal\.woff$/.exec(f)?.[1])
    // só os pedaços numerados e o `japanese`: latim já vem das outras famílias
    .filter((s): s is string => s !== undefined && (s === 'japanese' || /^\d+$/.test(s)))
    .sort();

/**
 * Pilha de `font-family`: `base`, os acidentes (♯ ♭ ♮, na altura das letras, como no site) e depois todos os pedaços do Noto Sans JP. Cada pedaço tem nome
 * próprio: com o mesmo nome em 120 arquivos, o satori usa só o primeiro e desenha o quadrado de "sem
 * glifo" nos caracteres que estão nos outros.
 */
export const ogFontStack = (base: string): string => [base, 'Acidentes', ...jpSlices().map((s) => `Noto Sans JP ${s}`)].join(', ');

/**
 * Big Shoulders 800 (títulos), IBM Plex Sans 400/600 (texto) e Noto Sans JP 400 (kana e kanji, que as
 * outras duas não têm). O Noto Sans JP vem fatiado em ~120 arquivos por faixa de caracteres; ler todos
 * custa uns 5 MB de disco, uma vez por build, e garante que nenhum título saia com quadrado.
 */
export async function ogFonts(): Promise<SatoriFont[]> {
  cache ??= [
    font('big-shoulders-display', 'Big Shoulders Display', 'latin-800-normal.woff', 800),
    font('ibm-plex-sans', 'IBM Plex Sans', 'latin-400-normal.woff', 400),
    font('ibm-plex-sans', 'IBM Plex Sans', 'latin-600-normal.woff', 600),
    // o mesmo desenho do site (src/assets/fontes/acidentes.woff2), em TTF: o satori não lê woff2.
    // Gerado junto com ele por scripts/make-accidentals.py. Vem antes do Noto Sans JP, que desenharia ♯ e ♭ largos.
    { name: 'Acidentes', data: readFileSync(join(process.cwd(), 'src/assets/fontes/acidentes.ttf')), weight: 400, style: 'normal' },
    ...jpSlices().map((s) => font('noto-sans-jp', `Noto Sans JP ${s}`, `${s}-400-normal.woff`, 400)),
  ];
  return cache;
}

function font(pkg: string, name: string, suffix: string, weight: SatoriFont['weight']): SatoriFont {
  return { name, data: readFileSync(join(files(pkg), `${pkg}-${suffix}`)), weight, style: 'normal' };
}
