import { describe, expect, it } from 'vitest';
import { RIFF_LEVELS, RIFF_SCALES, RIFF_TUNINGS, generateRiff, type RiffOptions } from '../../../src/riff/generate';
import { DEFAULT_RIFF, readRiffParams, riffSearch } from '../../../src/riff/params';
import { ROOTS, parseNote } from '../../../src/theory';

const FULL = '?tom=mi&escala=pentatonica-menor&afinacao=padrao&nivel=facil&compassos=2&bpm=90&riff=1';

describe('readRiffParams', () => {
  it('sem parâmetros: o padrão, com a afinação salva', () => {
    expect(readRiffParams('', 'padrao')).toEqual({ options: DEFAULT_RIFF, canonicalSearch: FULL });
    expect(readRiffParams('', 'drop-c').options).toEqual({ ...DEFAULT_RIFF, tuning: 'drop-c' });
  });

  it('a URL leva tudo: quem abre o link não depende da própria afinação salva', () => {
    expect(riffSearch(DEFAULT_RIFF)).toBe(FULL);
    expect(readRiffParams(FULL, 'drop-c')).toEqual({ options: DEFAULT_RIFF, canonicalSearch: null });
  });

  it.each<[string, Partial<RiffOptions>]>([
    ['tom=xx', {}],
    ['tom=__proto__', {}],
    ['tom=re-sustenido', { tonic: parseNote('Eb')! }],
    ['escala=maior', {}],
    ['escala=frigio', { scale: 'frigio' }],
    ['afinacao=nada', {}],
    ['afinacao=constructor', {}],
    ['afinacao=mi-bemol', { tuning: 'meio-tom-abaixo' }],
    ['nivel=impossivel', {}],
    ['nivel=dificil', { level: 'dificil' }],
    ['compassos=3', {}],
    ['compassos=1', { bars: 1 }],
    ['bpm=49', {}],
    ['bpm=181', {}],
    ['bpm=90.5', {}],
    ['bpm=1e2', {}],
    ['bpm=', {}],
    ['bpm=180', { bpm: 180 }],
    ['riff=0', {}],
    ['riff=-3', {}],
    ['riff=1000000', {}],
    ['riff=NaN', {}],
    ['riff=999999', { seed: 999_999 }],
    ['tom=la&tom=sol', { tonic: parseNote('A')! }],
    ['tom=xx&tom=sol', {}],
    ['riff=%34%32', { seed: 42 }],
    ['%E0%A4%A', {}],
  ])('campo a campo: %s', (query, expected) => {
    const { options, canonicalSearch } = readRiffParams(`?${query}&utm=x`, 'padrao');
    expect(options).toEqual({ ...DEFAULT_RIFF, ...expected });
    expect(canonicalSearch?.startsWith(riffSearch(options))).toBe(true);
    expect(canonicalSearch).toContain('utm=x');
  });

  it('um campo inválido não derruba os outros', () => {
    const { options } = readRiffParams('?tom=la&escala=xx&nivel=medio&riff=42', 'drop-d');
    expect(options).toEqual({ ...DEFAULT_RIFF, tonic: parseNote('A')!, tuning: 'drop-d', level: 'medio', seed: 42 });
  });

  it('ida e volta de todas as combinações, com o mesmo riff', () => {
    let i = 0;
    for (const { note: tonic } of ROOTS) {
      for (const scale of RIFF_SCALES) {
        for (const tuning of RIFF_TUNINGS) {
          for (const level of RIFF_LEVELS) {
            for (const bars of [1, 2] as const) {
              i++;
              const o: RiffOptions = { tonic, scale, tuning, level, bars, bpm: 50 + (i % 131), seed: i };
              const back = readRiffParams(riffSearch(o), 'open-g');
              expect(back).toEqual({ options: o, canonicalSearch: null });
              if (i % 25 === 0) expect(generateRiff(back.options)).toEqual(generateRiff(o));
            }
          }
        }
      }
    }
  });

  it('parâmetros de fora ficam, e não tornam a URL não canônica', () => {
    expect(readRiffParams(`${FULL}&utm=x`, 'padrao').canonicalSearch).toBeNull();
  });
});
