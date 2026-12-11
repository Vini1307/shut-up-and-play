import { describe, expect, it } from 'vitest';
import {
  alternateTonic,
  chordSymbol,
  degreeToChord,
  diatonicChords,
  formatDegree,
  keyAccidentalCount,
  keyNamePt,
  keySlug,
  keyTonics,
  noteSymbol,
  parseDegree,
  parseKeySlug,
  parseNote,
  preferredTonic,
  spellInKey,
  type SpelledNote,
} from '../../../src/theory';

const n = (s: string): SpelledNote => parseNote(s)!;
const sym = (x: SpelledNote | null) => (x ? noteSymbol(x) : null);

describe('diatonicChords', () => {
  it('Dó maior, tríades', () => {
    const ch = diatonicChords(n('C'), 'maior', 'triades');
    expect(ch.map((c) => chordSymbol(c.root, c.quality))).toEqual([
      'C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim',
    ]);
    expect(ch.map((c) => c.fn)).toEqual(['T', 'SD', 'T', 'SD', 'D', 'T', 'D']);
    expect(ch.map((c) => c.token)).toEqual(['I', 'ii', 'iii', 'IV', 'V', 'vi', 'viio']);
  });

  it('Lá menor, tétrades', () => {
    const ch = diatonicChords(n('A'), 'menor', 'tetrades');
    expect(ch.map((c) => c.token)).toEqual(['i7', 'ii7b5', 'III7M', 'iv7', 'v7', 'VI7M', 'VII7']);
    expect(ch.map((c) => c.fn)).toEqual(['T', 'SD', 'T', 'SD', 'D', 'SD', 'SD']);
  });

  it('Ré♭ maior usa G♭, nunca F♯', () => {
    expect(sym(diatonicChords(n('Db'), 'maior', 'triades')[3]!.root)).toBe('G♭');
  });
});

describe('degreeToChord', () => {
  it('bVII em Dó maior', () => {
    expect(degreeToChord('bVII', n('C'), 'maior')).toEqual({ root: n('Bb'), quality: 'maior' });
  });
  it('VII em Lá menor', () => {
    expect(degreeToChord('VII', n('A'), 'menor')).toEqual({ root: n('G'), quality: 'maior' });
  });
  it('IV em Lá menor (empréstimo dórico)', () => {
    expect(degreeToChord('IV', n('A'), 'menor')).toEqual({ root: n('D'), quality: 'maior' });
  });
  it('i5 em Mi menor', () => {
    expect(degreeToChord('i5', n('E'), 'menor')).toEqual({ root: n('E'), quality: '5' });
  });
  it('token inválido dá null', () => {
    expect(degreeToChord('Vi', n('C'), 'maior')).toBeNull();
  });
});

describe('parseDegree / formatDegree', () => {
  it('rejeita caixa mista e sufixos fora da lista', () => {
    for (const t of ['Vi', 'vi7M', 'IVo', 'VIII', '']) expect(parseDegree(t)).toBeNull();
  });
  it('aceita sufixos válidos', () => {
    expect(parseDegree('vii7b5')).toEqual({ accidental: 0, step: 7, quality: 'm7b5' });
    expect(parseDegree('#iv')).toEqual({ accidental: 1, step: 4, quality: 'menor' });
    expect(parseDegree('V7M')?.quality).toBe('7m');
    expect(parseDegree('I+')?.quality).toBe('aum');
    expect(parseDegree('iio7')?.quality).toBe('dim7');
  });
  it('formata para exibição', () => {
    expect(formatDegree('vii7b5')).toBe('viiø7');
    expect(formatDegree('bVII')).toBe('♭VII');
    expect(formatDegree('viio')).toBe('vii°');
    expect(formatDegree('viio7')).toBe('vii°7');
    expect(formatDegree('V7M')).toBe('V7M');
  });
});

describe('tons', () => {
  it('keyTonics maior', () => {
    const syms = keyTonics('maior').map(noteSymbol);
    for (const s of ['G♯', 'D♯', 'A♯']) expect(syms).not.toContain(s);
    for (const s of ['C♯', 'D♭', 'F♯', 'G♭', 'B', 'C♭']) expect(syms).toContain(s);
  });
  it('keyAccidentalCount', () => {
    expect(keyAccidentalCount(n('C'), 'maior')).toBe(0);
    expect(keyAccidentalCount(n('Db'), 'maior')).toBe(5);
    expect(keyAccidentalCount(n('F#'), 'menor')).toBe(3);
  });
  it('preferredTonic', () => {
    expect(sym(preferredTonic(1, 'maior'))).toBe('D♭');
    expect(sym(preferredTonic(6, 'maior'))).toBe('F♯');
    expect(sym(preferredTonic(3, 'menor'))).toBe('E♭');
    expect(sym(preferredTonic(8, 'menor'))).toBe('G♯');
  });
  it('alternateTonic', () => {
    expect(sym(alternateTonic(n('F#'), 'maior'))).toBe('G♭');
    expect(alternateTonic(n('C'), 'maior')).toBeNull();
  });
  it('slugs', () => {
    expect(sym(parseKeySlug('re-bemol'))).toBe('D♭');
    expect(keySlug(n('F#'))).toBe('fa-sustenido');
    expect(keySlug(n('C'))).toBe('do');
    expect(parseKeySlug('h')).toBeNull();
  });
  it('keyNamePt', () => {
    expect(keyNamePt(n('A'), 'menor')).toBe('Lá menor (Am)');
    expect(keyNamePt(n('Db'), 'maior')).toBe('Ré♭ maior (D♭)');
  });
  it('spellInKey', () => {
    expect(sym(spellInKey(10, n('C'), 'maior'))).toBe('B♭');
    expect(sym(spellInKey(6, n('D'), 'maior'))).toBe('F♯');
    expect(sym(spellInKey(1, n('G'), 'maior'))).toBe('C♯');
  });
});
