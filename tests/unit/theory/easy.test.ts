import { describe, expect, it } from 'vitest';
import { EASY_SHAPES, chordSymbol, easyVersion, simplifyQuality } from '../../../src/theory';

const easySymbols = EASY_SHAPES.map((s) => chordSymbol(s.root, s.quality));

describe('simplifyQuality', () => {
  it('aplica o mapa fixo', () => {
    expect(simplifyQuality('7m')).toBe('maior');
    expect(simplifyQuality('add9')).toBe('maior');
    expect(simplifyQuality('sus2')).toBe('maior');
    expect(simplifyQuality('sus4')).toBe('maior');
    expect(simplifyQuality('aum')).toBe('maior');
    expect(simplifyQuality('9')).toBe('7');
    expect(simplifyQuality('m7')).toBe('menor');
    expect(simplifyQuality('m7b5')).toBe('dim');
    expect(simplifyQuality('dim7')).toBe('dim');
  });
  it('não muda o resto', () => {
    for (const q of ['maior', 'menor', 'dim', '5', '7', '11', '13', '7-sustenido-9'] as const) {
      expect(simplifyQuality(q)).toBe(q);
    }
  });
});

describe('easyVersion', () => {
  it('simplifica qualidades sem pestana quando já cabe', () => {
    const v = easyVersion(['C7M', 'Am7', 'Dm7', 'G7'])!;
    expect(v.capo).toBe(0);
    expect(v.shapes).toEqual(['C', 'Am', 'Dm', 'G7']);
    expect(v.original).toEqual(['C7M', 'Am7', 'Dm7', 'G7']);
    expect(v.changed).toBe(true);
  });
  it('usa pestana para F, B♭, C', () => {
    const v = easyVersion(['F', 'B♭', 'C'])!;
    expect(v.capo).toBeGreaterThan(0);
    expect(v.shapes.every((s) => easySymbols.includes(s))).toBe(true);
    expect(v.easyCount).toBe(3);
    expect(v.changed).toBe(true);
  });
  it('descarta o baixo de acorde com barra e marca changed', () => {
    const v = easyVersion(['E/G#', 'A'])!;
    expect(v.shapes).toEqual(['E', 'A']);
    expect(v.capo).toBe(0);
    expect(v.changed).toBe(true);
  });
  it('diz que não há o que simplificar', () => {
    const v = easyVersion(['G', 'C', 'D'])!;
    expect(v.changed).toBe(false);
    expect(v.capo).toBe(0);
  });
  it('simplifica Bm7(b5) para dim', () => {
    expect(easyVersion(['Bm7(b5)'])!.shapes).toEqual(['Bdim']);
  });
  it('devolve null sem acordes', () => {
    expect(easyVersion(['xyz'])).toBeNull();
    expect(easyVersion([])).toBeNull();
  });
  it('mantém ordem e repetições', () => {
    expect(easyVersion(['C', 'G', 'C'])!.shapes).toEqual(['C', 'G', 'C']);
  });
  it('ignora símbolos que não são acorde no meio', () => {
    expect(easyVersion(['C', 'xyz', 'G'])!.shapes).toEqual(['C', 'G']);
  });
});
