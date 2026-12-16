import { describe, expect, it } from 'vitest';
import {
  ROOTS,
  SCALE_GROUPS,
  SCALE_TYPES,
  TUNINGS,
  chordNotes,
  compareScales,
  getScaleType,
  getTuning,
  neckPositions,
  noteSymbol,
  parentScale,
  parseChordSymbol,
  parseNote,
  preferredTonic,
  relativeScale,
  sameSpelling,
  scaleChords,
  scaleNotes,
  scaleShapes,
  scaleTonic,
  toPitchClass,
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

const SEVEN = SCALE_TYPES.filter((t) => t.degrees.length === 7).map((t) => t.id);
const JAPANESE = ['hirajoshi', 'in-sen', 'iwato', 'kumoijoshi', 'yo'] as const;

describe('SCALE_TYPES', () => {
  it('tem os 17 tipos, com a pentatônica menor primeiro e os grupos juntos', () => {
    expect(TYPE_IDS).toEqual([
      'pentatonica-menor', 'pentatonica-maior', 'blues', 'maior', 'menor',
      'menor-harmonica', 'frigio-dominante', 'frigio',
      'dorico', 'lidio', 'mixolidio', 'locrio',
      ...JAPANESE,
    ]);
    expect(SCALE_GROUPS.map((g) => [g.id, g.name])).toEqual([
      ['primeiras', 'Primeiras escalas'],
      ['menores', 'Menor harmônica e frígio'],
      ['modos', 'Modos gregos'],
      ['japonesas', 'Escalas japonesas'],
    ]);
    expect(SCALE_GROUPS.flatMap((g) => g.types.map((t) => t.id))).toEqual(TYPE_IDS);
    for (const g of SCALE_GROUPS) for (const t of g.types) expect(t.group).toBe(g.id);
  });
  it.each([
    ['maior', 'major', '1 2 3 4 5 6 7', 3],
    ['menor', 'aeolian', '1 2 ♭3 4 5 ♭6 ♭7', 3],
    ['pentatonica-menor', 'minor pentatonic', '1 ♭3 4 5 ♭7', 2],
    ['pentatonica-maior', 'major pentatonic', '1 2 3 5 6', 2],
    ['blues', 'blues', '1 ♭3 4 ♭5 5 ♭7', 2],
    ['menor-harmonica', 'harmonic minor', '1 2 ♭3 4 5 ♭6 7', 3, '7', 'menor'],
    ['frigio-dominante', 'phrygian dominant', '1 ♭2 3 4 5 ♭6 ♭7', 3, '3', 'frigio'],
    ['frigio', 'phrygian', '1 ♭2 ♭3 4 5 ♭6 ♭7', 3, '♭2', 'menor'],
    ['dorico', 'dorian', '1 2 ♭3 4 5 6 ♭7', 3, '6', 'menor'],
    ['lidio', 'lydian', '1 2 3 ♯4 5 6 7', 3, '♯4', 'maior'],
    ['mixolidio', 'mixolydian', '1 2 3 4 5 6 ♭7', 3, '♭7', 'maior'],
    ['locrio', 'locrian', '1 ♭2 ♭3 4 ♭5 ♭6 ♭7', 3, '♭5', 'menor'],
    ['hirajoshi', 'hirajoshi', '1 2 ♭3 5 ♭6', 2, undefined, 'menor'],
    ['in-sen', 'in-sen', '1 ♭2 4 5 ♭7', 2, undefined, 'menor'],
    ['iwato', 'iwato', '1 ♭2 4 ♭5 ♭7', 2, undefined, 'menor'],
    ['kumoijoshi', 'kumoijoshi', '1 ♭2 4 5 ♭6', 2, undefined, 'menor'],
    ['yo', 'ritusen', '1 2 4 5 6', 2, undefined, 'maior'],
  ] as [ScaleTypeId, string, string, number, string?, ScaleTypeId?][])(
    '%s: %s, graus %s, %i notas por corda',
    (id, tonal, degrees, notesPerString, characteristic, compareWith) => {
      const t = getScaleType(id);
      expect([t.tonal, t.degrees.join(' '), t.notesPerString]).toEqual([tonal, degrees, notesPerString]);
      expect([t.characteristic, t.compareWith]).toEqual([characteristic, compareWith]);
      if (characteristic) expect(t.degrees).toContain(characteristic);
    },
  );
  it('os graus escritos são a distância em semitons das notas (12 × 17)', () => {
    const NATURAL: Record<string, number> = { 1: 0, 2: 2, 3: 4, 4: 5, 5: 7, 6: 9, 7: 11 };
    for (const r of ROOTS) {
      for (const t of SCALE_TYPES) {
        const tonic = scaleTonic(r.note, t.id);
        const semis = scaleNotes(tonic, t.id).map((x) => (toPitchClass(x) - toPitchClass(tonic) + 12) % 12);
        const expected = t.degrees.map(
          (d) => NATURAL[d.slice(-1)]! + (d.startsWith('♭') ? -1 : d.startsWith('♯') ? 1 : 0),
        );
        expect(semis, `${r.slug} ${t.id}`).toEqual(expected);
      }
    }
  });
});

describe('scaleTonic', () => {
  const spelled = (s: string, type: ScaleTypeId) => noteSymbol(scaleTonic(n(s), type));
  it('escolhe a grafia com menos acidentes', () => {
    expect(spelled('Db', 'frigio')).toBe('C♯');
    expect(syms(scaleNotes(scaleTonic(n('Db'), 'frigio'), 'frigio'))).toBe('C♯ D E F♯ G♯ A B');
    expect(spelled('Db', 'menor')).toBe('C♯');
    expect(spelled('Ab', 'frigio')).toBe('G♯');
    expect(spelled('Eb', 'locrio')).toBe('D♯');
    expect(spelled('C#', 'lidio')).toBe('D♭');
    expect(spelled('C#', 'maior')).toBe('D♭');
    expect(spelled('Ab', 'menor')).toBe('G♯');
    expect(spelled('Ab', 'blues')).toBe('G♯');
    expect(spelled('Eb', 'frigio')).toBe('D♯');
    expect(spelled('A', 'frigio')).toBe('A');
  });
  it('no empate fica a grafia de ROOTS', () => {
    expect(spelled('F#', 'maior')).toBe('F♯'); // 6 ♯ contra 6 ♭
    expect(spelled('Eb', 'menor')).toBe('E♭');
    expect(spelled('C#', 'yo')).toBe('C♯'); // 5 ♯ contra 5 ♭
  });
  it('maior e menor são escritas como no ciclo das quintas e no montador (preferredTonic)', () => {
    for (const r of ROOTS) {
      for (const mode of ['maior', 'menor'] as const) {
        expect(scaleTonic(r.note, mode), `${r.slug} ${mode}`).toEqual(preferredTonic(toPitchClass(r.note), mode));
      }
    }
  });
  it('nas primeiras escalas, só 5 páginas trocam a tônica da URL', () => {
    const changed = ROOTS.flatMap((r) =>
      (['pentatonica-menor', 'pentatonica-maior', 'blues', 'maior', 'menor'] as const).flatMap((type) => {
        const tonic = noteSymbol(scaleTonic(r.note, type));
        return tonic === noteSymbol(r.note) ? [] : [`${r.slug}/${type}: ${tonic}`];
      }),
    );
    expect(changed).toEqual([
      'do-sustenido/pentatonica-maior: D♭',
      'do-sustenido/maior: D♭',
      'la-bemol/pentatonica-menor: G♯',
      'la-bemol/blues: G♯',
      'la-bemol/menor: G♯',
    ]);
  });
  it('nenhum dobrado acidente nas notas e acordes (12 × 17)', () => {
    for (const r of ROOTS) {
      for (const { id } of SCALE_TYPES) {
        const tonic = scaleTonic(r.note, id);
        expect(toPitchClass(tonic)).toBe(toPitchClass(r.note));
        const text = [syms(scaleNotes(tonic, id)), ...scaleChords(tonic, id).map((c) => c.symbol)].join(' ');
        expect(text, `${r.slug} ${id}`).not.toMatch(/[𝄫𝄪]/u);
      }
    }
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
  it.each([
    ['E', 'frigio', 'E F G A B C D'],
    ['E', 'frigio-dominante', 'E F G♯ A B C D'],
    ['A', 'menor-harmonica', 'A B C D E F G♯'],
    ['D', 'dorico', 'D E F G A B C'],
    ['F', 'lidio', 'F G A B C D E'],
    ['G', 'mixolidio', 'G A B C D E F'],
    ['B', 'locrio', 'B C D E F G A'],
    ['E', 'hirajoshi', 'E F♯ G B C'],
    ['A', 'in-sen', 'A B♭ D E G'],
    ['B', 'iwato', 'B C E F A'],
    ['E', 'kumoijoshi', 'E F A B C'],
    ['C', 'yo', 'C D F G A'],
  ] as [string, ScaleTypeId, string][])('%s %s = %s', (tonic, type, notes) => {
    expect(syms(scaleNotes(n(tonic), type))).toBe(notes);
  });
  it('a ♭5 do lócrio não é simplificada como a da blues', () => {
    expect(syms(scaleNotes(n('F'), 'locrio'))).toBe('F G♭ A♭ B♭ C♭ D♭ E♭');
  });
  it('escalas de 7 notas têm letras distintas e consecutivas (todas as raízes e tipos)', () => {
    const LETTERS = 'CDEFGAB';
    for (const r of ROOTS) {
      for (const type of SEVEN) {
        const notes = scaleNotes(scaleTonic(r.note, type), type);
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
          expect(shapes).toHaveLength(type.degrees.length === 7 ? 7 : 5);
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

describe('largura dos desenhos (casas que a mão cobre)', () => {
  const widest = (types: readonly ScaleTypeId[], tunings: readonly (typeof TUNINGS)[number][]) =>
    Math.max(
      ...tunings.flatMap((t) =>
        ROOTS.flatMap((r) =>
          types.flatMap((type) =>
            scaleShapes(t, scaleTonic(r.note, type), type).map((s) => s.frets.to - s.frets.from + 1),
          ),
        ),
      ),
    );
  const fourths = TUNINGS.filter((t) => ['padrao', 'abaixada', '7-cordas'].includes(t.family));
  it('nenhuma corda pede mais de 5 casas de abertura, em nenhuma afinação', () => {
    for (const t of TUNINGS) {
      for (const r of ROOTS) {
        for (const type of TYPE_IDS) {
          for (const shape of scaleShapes(t, scaleTonic(r.note, type), type)) {
            t.strings.forEach((_, s) => {
              const frets = shape.positions.filter((p) => p.string === s).map((p) => p.fret);
              expect(Math.max(...frets) - Math.min(...frets) + 1, `${t.id} ${type}`).toBeLessThanOrEqual(5);
            });
          }
        }
      }
    }
  });
  it('escalas japonesas: até 6 casas nas afinações em quartas, até 7 nas drop e abertas', () => {
    expect(widest(JAPANESE, fourths)).toBe(6);
    expect(widest(JAPANESE, TUNINGS)).toBe(7);
  });
  it('7 notas: até 7 casas em quartas e drop, e até 9 nas abertas (maior e menor já iam a 8)', () => {
    expect(widest(SEVEN, TUNINGS.filter((t) => t.family !== 'aberta'))).toBe(7);
    expect(widest(SEVEN, TUNINGS)).toBe(9);
    expect(widest(['maior', 'menor'], TUNINGS)).toBe(8);
  });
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
  it('a tônica relativa usa a grafia da página de destino', () => {
    expect(rel('C#', 'maior')).toBe('B♭ menor');
    expect(rel('F', 'menor')).toBe('A♭ maior');
    expect(rel('Ab', 'menor')).toBe('B maior');
    expect(rel('Eb', 'menor')).toBe('F♯ maior');
    expect(rel('C#', 'pentatonica-maior')).toBe('B♭ pentatonica-menor');
    for (const r of ROOTS) {
      for (const type of ['maior', 'menor', 'pentatonica-maior', 'pentatonica-menor'] as const) {
        const t = relativeScale(r.note, type)!;
        const page = ROOTS.find((x) => toPitchClass(x.note) === toPitchClass(t.tonic))!;
        expect(t.tonic).toEqual(scaleTonic(page.note, t.type));
      }
    }
  });
  it('modos apontam para a maior com as mesmas notas', () => {
    expect(rel('E', 'frigio')).toBe('C maior');
    expect(rel('D', 'dorico')).toBe('C maior');
    expect(rel('F', 'lidio')).toBe('C maior');
    expect(rel('G', 'mixolidio')).toBe('C maior');
    expect(rel('B', 'locrio')).toBe('C maior');
    expect(rel('Eb', 'frigio')).toBe('B maior');
  });
  it('menor harmônica ↔ frígio dominante, na grafia da página de destino', () => {
    expect(rel('A', 'menor-harmonica')).toBe('E frigio-dominante');
    expect(rel('E', 'frigio-dominante')).toBe('A menor-harmonica');
    expect(rel('C#', 'menor-harmonica')).toBe('G♯ frigio-dominante');
    expect(rel('G#', 'frigio-dominante')).toBe('C♯ menor-harmonica');
  });
  it('a relativa tem as mesmas notas (12 × todos os tipos com relativa)', () => {
    const pcs = (tonic: SpelledNote, type: ScaleTypeId) =>
      scaleNotes(tonic, type).map(toPitchClass).sort((a, b) => a - b);
    for (const r of ROOTS) {
      for (const type of TYPE_IDS) {
        const tonic = scaleTonic(r.note, type);
        const relative = relativeScale(tonic, type);
        if (relative) expect(pcs(relative.tonic, relative.type), `${r.slug} ${type}`).toEqual(pcs(tonic, type));
      }
    }
  });
  it('blues e japonesas → null', () => {
    for (const type of ['blues', ...JAPANESE] as const) expect(relativeScale(n('A'), type)).toBeNull();
  });
});

describe('parentScale', () => {
  it('a blues vem da pentatônica; as japonesas são recortes de escalas de 7 notas', () => {
    expect(parentScale('blues')).toBe('pentatonica-menor');
    expect(JAPANESE.map(parentScale)).toEqual(['menor', 'frigio', 'locrio', 'frigio', 'maior']);
    for (const type of JAPANESE) {
      const parent = getScaleType(parentScale(type)!).degrees;
      expect(getScaleType(type).degrees.filter((d) => !parent.includes(d)), type).toEqual([]);
    }
  });
  it('toda escala tem relativa ou escala de origem, nunca as duas', () => {
    for (const type of TYPE_IDS) {
      expect([relativeScale(n('A'), type), parentScale(type)].filter(Boolean), type).toHaveLength(1);
    }
  });
});

describe('sameSpelling: a escala e a do link escrevem igual as notas em comum', () => {
  const differs = (other: (r: SpelledNote, type: ScaleTypeId) => { tonic: SpelledNote; type: ScaleTypeId } | null) =>
    ROOTS.flatMap((r) =>
      TYPE_IDS.flatMap((type) => {
        const tonic = scaleTonic(r.note, type);
        const o = other(r.note, type);
        if (!o || sameSpelling({ tonic, type }, o)) return [];
        return [`${noteSymbol(tonic)} ${type} × ${noteSymbol(o.tonic)} ${o.type}`];
      }),
    );
  it('vê a diferença e aceita um recorte', () => {
    expect(sameSpelling({ tonic: n('Eb'), type: 'menor' }, { tonic: n('F#'), type: 'maior' })).toBe(false);
    expect(sameSpelling({ tonic: n('E'), type: 'hirajoshi' }, { tonic: n('E'), type: 'menor' })).toBe(true);
  });
  it('relativa: só estas exceções, todas ligadas a Fá♯/Sol♭ maior (6 ♯ ou 6 ♭)', () => {
    expect(differs((r, type) => relativeScale(r, type))).toEqual([
      'E♭ pentatonica-menor × F♯ pentatonica-maior',
      'E♭ menor × F♯ maior',
      'F locrio × F♯ maior',
      'F♯ pentatonica-maior × E♭ pentatonica-menor',
      'F♯ maior × E♭ menor',
      'A♭ dorico × F♯ maior',
      'B♭ frigio × F♯ maior',
    ]);
  });
  it('escala de origem: só estas exceções', () => {
    expect(
      differs((r, type) => {
        const parent = parentScale(type);
        return parent && { tonic: scaleTonic(r, parent), type: parent };
      }),
    ).toEqual(['C♯ yo × D♭ maior']);
  });
});

describe('compareScales', () => {
  const cmp = (tonic: string, type: ScaleTypeId) => {
    const c = compareScales(n(tonic), type);
    return c && `${c.base}: ${c.changes.map((x) => `${x.from}→${x.to} ${noteSymbol(x.note)}`).join(', ')}`;
  };
  it.each([
    ['E', 'frigio', 'menor: 2→♭2 F'],
    ['E', 'frigio-dominante', 'frigio: ♭3→3 G♯'],
    ['A', 'menor-harmonica', 'menor: ♭7→7 G♯'],
    ['D', 'dorico', 'menor: ♭6→6 B'],
    ['F', 'lidio', 'maior: 4→♯4 B'],
    ['G', 'mixolidio', 'maior: 7→♭7 F'],
    ['B', 'locrio', 'menor: 2→♭2 C, 5→♭5 F'],
  ] as [string, ScaleTypeId, string][])('%s %s: %s', (tonic, type, expected) => {
    expect(cmp(tonic, type)).toBe(expected);
  });
  it('null sem escala de comparação ou com escala de 5 notas', () => {
    for (const type of ['maior', 'menor', 'blues', 'pentatonica-menor', ...JAPANESE] as const) {
      expect(cmp('A', type)).toBeNull();
    }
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
  const label = (tonic: string, type: ScaleTypeId) =>
    scaleChords(n(tonic), type).map((c) => `${c.symbol} ${c.degree}`).join(', ');
  // diminuto = "dim", como no resto do site ("°" sozinho é lido como °7)
  it.each([
    ['A', 'menor-harmonica', 'Am i, Bdim ii°, C+ ♭III+, Dm iv, E V, F ♭VI, G♯dim vii°'],
    ['E', 'frigio-dominante', 'E I, F ♭II, G♯dim iii°, Am iv, Bdim v°, C+ ♭VI+, Dm ♭vii'],
    ['E', 'frigio', 'Em i, F ♭II, G ♭III, Am iv, Bdim v°, C ♭VI, Dm ♭vii'],
    ['D', 'dorico', 'Dm i, Em ii, F ♭III, G IV, Am v, Bdim vi°, C ♭VII'],
    ['F', 'lidio', 'F I, G II, Am iii, Bdim ♯iv°, C V, Dm vi, Em vii'],
    ['G', 'mixolidio', 'G I, Am ii, Bdim iii°, C IV, Dm v, Em vi, F ♭VII'],
    ['B', 'locrio', 'Bdim i°, C ♭II, Dm ♭iii, Em iv, F ♭V, G ♭VI, Am ♭vii'],
  ] as [string, ScaleTypeId, string][])('%s %s: tríade em cada grau', (tonic, type, expected) => {
    expect(label(tonic, type)).toBe(expected);
  });
  it.each([
    ['E', 'hirajoshi', 'Em i, C ♭VI, E5 I5, B5 V5, C5 ♭VI5'],
    ['A', 'in-sen', 'Gm ♭vii, A5 I5, D5 IV5, G5 ♭VII5'],
    ['B', 'iwato', 'F ♭V, Am ♭vii, E5 IV5, F5 ♭V5, A5 ♭VII5'],
    ['E', 'kumoijoshi', 'F ♭II, Am iv, E5 I5, F5 ♭II5, A5 IV5'],
    ['C', 'yo', 'Dm ii, F IV, C5 I5, D5 II5, F5 IV5, G5 V5'],
  ] as [string, ScaleTypeId, string][])('%s %s: só tríades e power chords dentro da escala', (tonic, type, expected) => {
    expect(label(tonic, type)).toBe(expected);
  });
  it('nas escalas novas, toda nota de todo acorde está na escala (12 raízes)', () => {
    const fresh = SCALE_TYPES.filter((t) => t.group !== 'primeiras').map((t) => t.id);
    for (const r of ROOTS) {
      for (const type of fresh) {
        const tonic = scaleTonic(r.note, type);
        const pcs = new Set(scaleNotes(tonic, type).map(toPitchClass));
        for (const c of scaleChords(tonic, type)) {
          const chord = parseChordSymbol(c.symbol)!;
          expect(chordNotes(chord.root, chord.quality).every((x) => pcs.has(toPitchClass(x))), c.symbol).toBe(true);
        }
      }
    }
  });
});
