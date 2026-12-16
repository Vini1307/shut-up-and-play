import { describe, expect, it } from 'vitest';
import { DEFAULT_CIRCLE, circleSearch, readCircleParams } from '../../../src/lib/circleParams';
import { keyTonics, parseNote, type KeyRef, type Mode } from '../../../src/theory';

const key = (tonic: string, mode: Mode): KeyRef => ({ tonic: parseNote(tonic)!, mode });

describe('circleParams', () => {
  it('o padrão é Dó maior e não aparece na URL', () => {
    expect(DEFAULT_CIRCLE).toEqual(key('C', 'maior'));
    expect(circleSearch(DEFAULT_CIRCLE)).toBe('');
  });

  it.each<[string, KeyRef, string | null]>([
    ['', DEFAULT_CIRCLE, null],
    ['?tom=la&modo=menor', key('A', 'menor'), null],
    ['?modo=menor', key('C', 'menor'), null],
    ['?tom=sol-bemol', key('Gb', 'maior'), null],
    ['?tom=la&utm=x', key('A', 'maior'), null],
    ['?tom=do&modo=maior', DEFAULT_CIRCLE, ''],
    ['?modo=menor&tom=la', key('A', 'menor'), '?tom=la&modo=menor'],
    ['?tom=xx', DEFAULT_CIRCLE, ''],
    ['?tom=xx&utm=x', DEFAULT_CIRCLE, '?utm=x'],
    ['?tom=la&modo=dorico', key('A', 'maior'), '?tom=la'],
    ['?tom=sol-bemol&modo=menor', key('F#', 'menor'), '?tom=fa-sustenido&modo=menor'],
  ])('lê "%s"', (search, expected, canonicalSearch) => {
    expect(readCircleParams(search)).toEqual({ key: expected, canonicalSearch });
  });

  it('ida e volta de todos os tons', () => {
    for (const mode of ['maior', 'menor'] as const) {
      for (const tonic of keyTonics(mode)) {
        const k = { tonic, mode };
        expect(readCircleParams(circleSearch(k))).toEqual({ key: k, canonicalSearch: null });
      }
    }
  });

  it('trocar de tom mantém os parâmetros de fora', () => {
    expect(circleSearch(key('E', 'menor'), '?utm=x&tom=la')).toBe('?tom=mi&modo=menor&utm=x');
    expect(circleSearch(DEFAULT_CIRCLE, '?tom=la&utm=x')).toBe('?utm=x');
  });
});
