import { describe, expect, it } from 'vitest';
import {
  ROOTS,
  SCALE_TYPES,
  TUNINGS,
  getTuning,
  neckPositions,
  noteSymbol,
  parseNote,
  relativeScale,
  scaleChords,
  scaleNotes,
  scaleShapes,
  type ScaleShape,
  type ScaleTypeId,
  type SpelledNote,
} from '../../../src/theory';

const n = (s: string): SpelledNote => parseNote(s)!;
const std = getTuning('padrao')!;
const syms = (notes: SpelledNote[]) => notes.map(noteSymbol).join(' ');
const TYPE_IDS = SCALE_TYPES.map((t) => t.id);

/** Casas por corda, da corda 6 (grave) para a 1: "5,8 | 5,7 | …". */
function fretsByString(shape: ScaleShape, strings = 6): string {
  return Array.from({ length: strings }, (_, s) =>
    shape.positions
      .filter((p) => p.string === s)
      .map((p) => p.fret)
      .sort((a, b) => a - b)
      .join(','),
  ).join(' | ');
}

describe('SCALE_TYPES', () => {
  it('tem os 5 tipos com graus e notas por corda', () => {
    expect(TYPE_IDS).toEqual(['maior', 'menor', 'pentatonica-menor', 'pentatonica-maior', 'blues']);
    const byId = Object.fromEntries(SCALE_TYPES.map((t) => [t.id, t]));
    expect(byId.maior!.degrees).toEqual(['1', '2', '3', '4', '5', '6', '7']);
    expect(byId.menor!.degrees).toEqual(['1', '2', '♭3', '4', '5', '♭6', '♭7']);
    expect(byId['pentatonica-menor']!.degrees).toEqual(['1', '♭3', '4', '5', '♭7']);
    expect(byId['pentatonica-maior']!.degrees).toEqual(['1', '2', '3', '5', '6']);
    expect(byId.blues!.degrees).toEqual(['1', '♭3', '4', '♭5', '5', '♭7']);
    expect(SCALE_TYPES.map((t) => t.notesPerString)).toEqual([3, 3, 2, 2, 2]);
    expect(SCALE_TYPES.map((t) => t.tonal)).toEqual([
      'major', 'aeolian', 'minor pentatonic', 'major pentatonic', 'blues',
    ]);
  });
});

describe('scaleNotes', () => {
  it('valores conhecidos', () => {
    expect(syms(scaleNotes(n('C'), 'maior'))).toBe('C D E F G A B');
    expect(syms(scaleNotes(n('F#'), 'menor'))).toBe('F♯ G♯ A B C♯ D E');
    expect(syms(scaleNotes(n('Eb'), 'maior'))).toBe('E♭ F G A♭ B♭ C D');
    expect(syms(scaleNotes(n('A'), 'blues'))).toBe('A C D E♭ E G');
  });
  it('blues: a ♭5 é simplificada (sem 𝄫 nem C♭/F♭ na ♭5)', () => {
    expect(syms(scaleNotes(n('Eb'), 'blues'))).toBe('E♭ G♭ A♭ A B♭ D♭');
    expect(syms(scaleNotes(n('Ab'), 'blues'))).toBe('A♭ C♭ D♭ D E♭ G♭');
    expect(syms(scaleNotes(n('F'), 'blues'))).toBe('F A♭ B♭ B C E♭');
    expect(syms(scaleNotes(n('Bb'), 'blues'))).toBe('B♭ D♭ E♭ E F A♭');
    for (const r of ROOTS) expect(syms(scaleNotes(r.note, 'blues'))).not.toMatch(/[𝄫𝄪]/u);
  });
  it('não simplifica C♭/F♭ nas escalas de 7 notas', () => {
    expect(syms(scaleNotes(n('Ab'), 'menor'))).toBe('A♭ B♭ C♭ D♭ E♭ F♭ G♭');
    expect(syms(scaleNotes(n('Eb'), 'menor'))).toBe('E♭ F G♭ A♭ B♭ C♭ D♭');
  });
  it('escalas de 7 notas têm letras distintas e consecutivas (12 raízes × maior/menor)', () => {
    const LETTERS = 'CDEFGAB';
    for (const r of ROOTS) {
      for (const type of ['maior', 'menor'] as const) {
        const notes = scaleNotes(r.note, type);
        expect(notes).toHaveLength(7);
        const start = LETTERS.indexOf(notes[0]!.letter);
        notes.forEach((x, i) => expect(x.letter).toBe(LETTERS[(start + i) % 7]));
      }
    }
  });
});

describe('scaleShapes (afinação padrão)', () => {
  it('Lá pentatônica menor, desenho 1', () => {
    const [s1] = scaleShapes(std, n('A'), 'pentatonica-menor');
    expect(s1!.index).toBe(1);
    expect(fretsByString(s1!)).toBe('5,8 | 5,7 | 5,7 | 5,7 | 5,8 | 5,8');
    const roots = s1!.positions.filter((p) => p.isRoot).map((p) => `${6 - p.string}/${p.fret}`);
    expect(roots.sort()).toEqual(['1/5', '4/7', '6/5']);
    expect(s1!.frets).toEqual({ from: 5, to: 8 });
    const p = s1!.positions.find((x) => x.string === 0 && x.fret === 5)!;
    expect(p.degree).toBe('1');
    expect(p.midi).toBe(45);
  });
  it('Lá pentatônica menor, desenho 2', () => {
    const s2 = scaleShapes(std, n('A'), 'pentatonica-menor')[1]!;
    expect(s2.index).toBe(2);
    expect(fretsByString(s2)).toBe('8,10 | 7,10 | 7,10 | 7,9 | 8,10 | 8,10');
  });
  it('Lá blues, desenho 1 = pentatônica + ♭5 na corda 5 casa 6 e corda 3 casa 8', () => {
    const pent = scaleShapes(std, n('A'), 'pentatonica-menor')[0]!;
    const blues = scaleShapes(std, n('A'), 'blues')[0]!;
    const key = (p: { string: number; fret: number }) => `${p.string}:${p.fret}`;
    const pentKeys = new Set(pent.positions.map(key));
    const extra = blues.positions.filter((p) => !pentKeys.has(key(p)));
    expect(extra.map((p) => `${6 - p.string}/${p.fret}/${p.degree}`).sort()).toEqual([
      '3/8/♭5',
      '5/6/♭5',
    ]);
    expect(blues.positions).toHaveLength(pent.positions.length + 2);
  });
  it('Sol maior, desenho 1, 3 notas por corda', () => {
    const s1 = scaleShapes(std, n('G'), 'maior')[0]!;
    expect(fretsByString(s1)).toBe('3,5,7 | 3,5,7 | 4,5,7 | 4,5,7 | 5,7,8 | 5,7,8');
  });
  it('contagem de desenhos', () => {
    const count = (t: ScaleTypeId) => scaleShapes(std, n('A'), t).length;
    expect(count('pentatonica-menor')).toBe(5);
    expect(count('pentatonica-maior')).toBe(5);
    expect(count('blues')).toBe(5);
    expect(count('maior')).toBe(7);
    expect(count('menor')).toBe(7);
  });
  it('os desenhos sobem pelo braço a partir da tônica', () => {
    const shapes = scaleShapes(std, n('A'), 'pentatonica-menor');
    const starts = shapes.map((s) => Math.min(...s.positions.filter((p) => p.string === 0).map((p) => p.fret)));
    expect(starts).toEqual([5, 8, 10, 12, 15]);
  });
});

describe('scaleShapes (todas as afinações, raízes e tipos)', () => {
  for (const tuning of TUNINGS) {
    it(tuning.id, () => {
      for (const r of ROOTS) {
        for (const type of SCALE_TYPES) {
          const shapes = scaleShapes(tuning, r.note, type.id);
          expect(shapes).toHaveLength(type.id === 'maior' || type.id === 'menor' ? 7 : 5);
          shapes.forEach((shape, i) => {
            expect(shape.index).toBe(i + 1);
            expect(shape.positions.some((p) => p.isRoot)).toBe(true);
            const frets = shape.positions.map((p) => p.fret);
            expect(shape.frets).toEqual({ from: Math.min(...frets), to: Math.max(...frets) });
            for (const p of shape.positions) {
              expect(p.fret).toBeGreaterThanOrEqual(0);
              expect(p.fret).toBeLessThanOrEqual(24);
              expect(type.degrees).toContain(p.degree);
              expect(p.midi).toBe(tuning.strings[p.string]! + p.fret);
            }
            for (let s = 0; s < tuning.strings.length; s++) {
              const isBlueNote = (d: string) => type.id === 'blues' && d === '♭5';
              const onString = shape.positions.filter((p) => p.string === s && !isBlueNote(p.degree));
              expect(onString).toHaveLength(type.notesPerString);
            }
          });
        }
      }
    });
  }
});

describe('neckPositions', () => {
  it('Lá pentatônica menor, casas 0–15, padrão: 7 notas por corda (42)', () => {
    const pos = neckPositions(std, n('A'), 'pentatonica-menor');
    expect(pos).toHaveLength(42);
    const fretsOn = (s: number) => pos.filter((p) => p.string === s).map((p) => p.fret).sort((a, b) => a - b);
    expect(fretsOn(0)).toEqual([0, 3, 5, 8, 10, 12, 15]);
    expect(fretsOn(0)).toEqual(fretsOn(5));
    for (const p of pos) {
      expect(p.fret).toBeGreaterThanOrEqual(0);
      expect(p.fret).toBeLessThanOrEqual(15);
      expect(p.isRoot).toBe(p.degree === '1');
    }
  });
  it('respeita from/to', () => {
    const pos = neckPositions(std, n('A'), 'pentatonica-menor', 5, 8);
    expect(pos.every((p) => p.fret >= 5 && p.fret <= 8)).toBe(true);
    expect(pos.filter((p) => p.string === 0).map((p) => p.fret)).toEqual([5, 8]);
  });
  it('blues inclui a ♭5', () => {
    const pos = neckPositions(std, n('A'), 'blues');
    expect(pos.some((p) => p.string === 1 && p.fret === 6 && p.degree === '♭5')).toBe(true);
  });
});

describe('relativeScale', () => {
  const rel = (tonic: string, type: ScaleTypeId) => {
    const r = relativeScale(n(tonic), type);
    return r && `${noteSymbol(r.tonic)} ${r.type}`;
  };
  it('maior ↔ menor e pentatônicas', () => {
    expect(rel('C', 'maior')).toBe('A menor');
    expect(rel('A', 'menor')).toBe('C maior');
    expect(rel('Eb', 'maior')).toBe('C menor');
    expect(rel('C', 'menor')).toBe('E♭ maior');
    expect(rel('A', 'pentatonica-menor')).toBe('C pentatonica-maior');
    expect(rel('C', 'pentatonica-maior')).toBe('A pentatonica-menor');
    expect(rel('F#', 'menor')).toBe('A maior');
  });
  it('a tônica relativa usa a grafia canônica de ROOTS (página existente)', () => {
    expect(rel('C#', 'maior')).toBe('B♭ menor');
    expect(rel('Ab', 'menor')).toBe('B maior');
    expect(rel('Eb', 'menor')).toBe('F♯ maior');
    expect(rel('C#', 'pentatonica-maior')).toBe('B♭ pentatonica-menor');
    for (const r of ROOTS) {
      for (const type of ['maior', 'menor', 'pentatonica-maior', 'pentatonica-menor'] as const) {
        const t = relativeScale(r.note, type)!.tonic;
        expect(ROOTS.some((x) => x.note.letter === t.letter && x.note.alt === t.alt)).toBe(true);
      }
    }
  });
  it('blues → null', () => {
    expect(relativeScale(n('A'), 'blues')).toBeNull();
  });
});

describe('scaleChords', () => {
  const chordSyms = (tonic: string, type: ScaleTypeId) =>
    scaleChords(n(tonic), type).map((c) => c.symbol);
  it('maior e menor usam o campo harmônico (mesma grafia de diatonicChords)', () => {
    expect(chordSyms('C', 'maior')).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(chordSyms('A', 'menor')).toEqual(['Am', 'Bdim', 'C', 'Dm', 'Em', 'F', 'G']);
    expect(scaleChords(n('C'), 'maior').map((c) => c.degree)).toEqual([
      'I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°',
    ]);
  });
  it('pentatônica menor: i iv v + I7 IV7 V7 (blues)', () => {
    const cs = scaleChords(n('A'), 'pentatonica-menor');
    expect(cs.map((c) => c.symbol)).toEqual(['Am', 'Dm', 'Em', 'A7', 'D7', 'E7']);
    expect(cs.map((c) => c.degree)).toEqual(['i', 'iv', 'v', 'I7', 'IV7', 'V7']);
    expect(cs.map((c) => c.note)).toEqual([undefined, undefined, undefined, 'blues', 'blues', 'blues']);
  });
  it('blues: I7 IV7 V7 + I5 IV5 V5', () => {
    expect(chordSyms('A', 'blues')).toEqual(['A7', 'D7', 'E7', 'A5', 'D5', 'E5']);
  });
  it('pentatônica maior: I IV V vi', () => {
    expect(chordSyms('C', 'pentatonica-maior')).toEqual(['C', 'F', 'G', 'Am']);
    expect(chordSyms('Eb', 'pentatonica-maior')).toEqual(['E♭', 'A♭', 'B♭', 'Cm']);
  });
});
