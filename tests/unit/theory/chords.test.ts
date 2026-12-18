import { describe, expect, it } from 'vitest';
import { Chord } from 'tonal';
import {
  CHORD_QUALITIES,
  QUALITY_IDS,
  getQuality,
  ROOTS,
  chordNamePt,
  chordNotes,
  chordSymbol,
  parseChordSymbol,
  parseNote,
  noteSymbol,
  type SpelledNote,
} from '../../../src/theory';

const n = (s: string): SpelledNote => parseNote(s)!;
const spell = (xs: SpelledNote[]) => xs.map(noteSymbol).join(' ');

describe('chordNotes', () => {
  it('soletra pela raiz e fórmula', () => {
    expect(spell(chordNotes(n('Bb'), 'maior'))).toBe('B♭ D F');
    expect(spell(chordNotes(n('C'), 'm7b5'))).toBe('C E♭ G♭ B♭');
    expect(spell(chordNotes(n('E'), '7-sustenido-9'))).toBe('E G♯ B D F𝄪');
    expect(spell(chordNotes(n('C'), 'dim7'))).toBe('C E♭ G♭ B𝄫');
    // raízes com acidente dobrado (antes viravam "F#𝄪"/"Bb𝄫" e o tonal não entendia)
    expect(spell(chordNotes(n('F𝄪'), 'maior'))).toBe('F𝄪 A𝄪 C𝄪');
    expect(spell(chordNotes(n('B𝄫'), 'menor'))).toBe('B𝄫 D𝄫 F♭');
  });
});

describe('chordSymbol / chordNamePt', () => {
  it('cifra brasileira', () => {
    expect(chordSymbol(n('C'), 'm7b5')).toBe('Cm7(♭5)');
    expect(chordSymbol(n('Bb'), '7m')).toBe('B♭7M');
    expect(chordSymbol(n('A'), '5')).toBe('A5');
    expect(chordSymbol(n('E'), '7-sustenido-9')).toBe('E7(♯9)');
  });
  it('nome em português', () => {
    expect(chordNamePt(n('A'), 'm7')).toBe('Lá menor com sétima');
    expect(chordNamePt(n('C'), 'maior')).toBe('Dó maior');
    expect(chordNamePt(n('E'), '7')).toBe('Mi com sétima');
    expect(chordNamePt(n('Bb'), '7m')).toBe('Si♭ com sétima maior');
  });
});

describe('parseChordSymbol', () => {
  it.each(['Cmaj7', 'C7M', 'CM7', 'C△7'.replace('△', 'Δ')])('%s -> 7m', (s) => {
    expect(parseChordSymbol(s)).toEqual({ root: n('C'), quality: '7m' });
  });
  it.each(['Bbm7(b5)', 'B♭ø', 'Bbm7b5', 'B♭m7(♭5)'])('%s -> m7b5', (s) => {
    expect(parseChordSymbol(s)).toEqual({ root: n('Bb'), quality: 'm7b5' });
  });
  it.each(['Cmaj9', 'C7M(9)', 'C7M9', 'CM9', 'CΔ9', 'C7+(9)'])('%s -> 7m9', (s) => {
    expect(parseChordSymbol(s)).toEqual({ root: n('C'), quality: '7m9' });
  });
  it.each(['Em9', 'Em7(9)', 'Emin9', 'E-9'])('%s -> m9', (s) => {
    expect(parseChordSymbol(s)).toEqual({ root: n('E'), quality: 'm9' });
  });
  it.each(['C6', 'Cadd6', 'C(6)'])('%s -> 6', (s) => {
    expect(parseChordSymbol(s)).toEqual({ root: n('C'), quality: '6' });
  });
  it('símbolos dos tipos novos', () => {
    expect(chordSymbol(n('C'), '7m9')).toBe('C7M(9)');
    expect(chordSymbol(n('E'), 'm9')).toBe('Em9');
    expect(chordSymbol(n('A'), '6')).toBe('A6');
  });
  it('diminutos', () => {
    expect(parseChordSymbol('Cº')).toEqual({ root: n('C'), quality: 'dim7' });
    expect(parseChordSymbol('C°7')).toEqual({ root: n('C'), quality: 'dim7' });
    expect(parseChordSymbol('Cdim7')).toEqual({ root: n('C'), quality: 'dim7' });
    expect(parseChordSymbol('Cdim')).toEqual({ root: n('C'), quality: 'dim' });
  });
  it('raiz vs sufixo', () => {
    expect(parseChordSymbol('Bbm7')).toEqual({ root: n('Bb'), quality: 'm7' });
    expect(parseChordSymbol('Bb')).toEqual({ root: n('Bb'), quality: 'maior' });
    expect(parseChordSymbol('Bm')).toEqual({ root: n('B'), quality: 'menor' });
    expect(parseChordSymbol('C#m')).toEqual({ root: n('C#'), quality: 'menor' });
  });
  it('M vs m', () => {
    expect(parseChordSymbol('CM')?.quality).toBe('maior');
    expect(parseChordSymbol('Cm')?.quality).toBe('menor');
  });
  it('raízes em português', () => {
    expect(parseChordSymbol('Lám')).toEqual({ root: n('A'), quality: 'menor' });
    expect(parseChordSymbol('Dó7M')).toEqual({ root: n('C'), quality: '7m' });
    expect(parseChordSymbol('Rém')).toEqual({ root: n('D'), quality: 'menor' });
  });
  it('outros sufixos', () => {
    expect(parseChordSymbol('E7(#9)')?.quality).toBe('7-sustenido-9');
    expect(parseChordSymbol('E7(♯9)')?.quality).toBe('7-sustenido-9');
    expect(parseChordSymbol('C(9)')?.quality).toBe('add9');
    expect(parseChordSymbol('C7(9)')?.quality).toBe('9');
    for (const [sym, q] of [['E7(9)', '9'], ['E7(11)', '11'], ['E7(13)', '13']] as const)
      expect(parseChordSymbol(sym), sym).toEqual({ root: n('E'), quality: q });
    expect(parseChordSymbol('C+')?.quality).toBe('aum');
    expect(parseChordSymbol('Csus')?.quality).toBe('sus4');
    expect(parseChordSymbol('C-7')?.quality).toBe('m7');
  });
  it('rejeita lixo e chaves de Object.prototype', () => {
    expect(parseChordSymbol('xyz')).toBeNull();
    expect(parseChordSymbol('')).toBeNull();
    expect(parseChordSymbol('Cconstructor')).toBeNull();
    expect(parseChordSymbol('C__proto__')).toBeNull();
    expect(parseChordSymbol('CtoString')).toBeNull();
  });
  it('ida e volta com chordSymbol', () => {
    for (const cq of CHORD_QUALITIES) {
      const sym = chordSymbol(n('C'), cq.id);
      expect(parseChordSymbol(sym)?.quality, sym).toBe(cq.id);
    }
  });
});

describe('CHORD_QUALITIES', () => {
  it('tem 20 tipos com ids únicos', () => {
    expect(CHORD_QUALITIES).toHaveLength(20);
    expect(new Set(CHORD_QUALITIES.map((c) => c.id)).size).toBe(20);
  });
  it('tonal reconhece todos com raiz C', () => {
    for (const cq of CHORD_QUALITIES) {
      expect(Chord.get(`C${cq.tonal}`).empty, cq.id).toBe(false);
      expect(Chord.getChord(cq.tonal, 'C').empty, cq.id).toBe(false);
    }
  });
  it('formula bate com os intervalos do tonal', () => {
    const map: Record<string, string> = {
      '1P': '1', '2M': '2', '3m': '♭3', '3M': '3', '4P': '4', '5d': '♭5', '5P': '5',
      '5A': '♯5', '7d': '𝄫7', '7m': '♭7', '7M': '7', '9M': '9', '9A': '♯9',
      '11P': '11', '13M': '13', '6M': '6',
    };
    for (const cq of CHORD_QUALITIES) {
      const iv = Chord.getChord(cq.tonal, 'C').intervals.map((i) => map[i] ?? `?${i}`);
      expect(cq.formula, cq.id).toEqual(iv);
    }
  });
});

describe('ROOTS', () => {
  it('12 raízes em ordem', () => {
    expect(ROOTS.map((r) => r.slug)).toEqual([
      'do', 'do-sustenido', 're', 'mi-bemol', 'mi', 'fa', 'fa-sustenido',
      'sol', 'la-bemol', 'la', 'si-bemol', 'si',
    ]);
    expect(ROOTS.map((r) => noteSymbol(r.note)).join(' ')).toBe(
      'C C♯ D E♭ E F F♯ G A♭ A B♭ B',
    );
  });
});

describe('QUALITY_IDS / getQuality', () => {
  it('os 20 tipos, na ordem de CHORD_QUALITIES', () => {
    expect([...QUALITY_IDS]).toEqual(CHORD_QUALITIES.map((c) => c.id));
    expect(QUALITY_IDS).toHaveLength(20);
    expect(QUALITY_IDS.slice(-6)).toEqual(['9', 'm9', '7m9', '11', '13', '7-sustenido-9']);
  });
  it('getQuality devolve o tipo', () => {
    expect(getQuality('m7b5').symbol).toBe('m7(♭5)');
  });
});
