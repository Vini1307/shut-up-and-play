import { describe, expect, it } from 'vitest';
import {
  chordSymbol,
  circlePosition,
  circleSectors,
  diatonicChords,
  formatDegree,
  keyAccidentalCount,
  keyAtPosition,
  keySignature,
  keySlug,
  keyTonics,
  nextAngle,
  notePt,
  parseNote,
  relativeKey,
  scaleNotes,
  type KeyRef,
  type Mode,
} from '../../../src/theory';

const key = (tonic: string, mode: Mode = 'maior'): KeyRef => ({ tonic: parseNote(tonic)!, mode });
const ALL_KEYS: KeyRef[] = (['maior', 'menor'] as const).flatMap((mode) =>
  keyTonics(mode).map((tonic) => ({ tonic, mode })),
);
const name = (k: KeyRef) => `${keySlug(k.tonic)} ${k.mode}`;
const signature = (k: KeyRef) => keySignature(k).map(notePt).join(' ');

describe('circlePosition e keyAtPosition', () => {
  it('os 12 maiores, no sentido horário a partir de Dó', () => {
    const majors = ['C', 'G', 'D', 'A', 'E', 'B', 'F#', 'Db', 'Ab', 'Eb', 'Bb', 'F'];
    expect(majors.map((t) => circlePosition(key(t)))).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it('os relativos dividem a posição', () => {
    expect(circlePosition(key('A', 'menor'))).toBe(0);
    expect(circlePosition(key('D', 'menor'))).toBe(11);
    for (const k of ALL_KEYS) expect(circlePosition(relativeKey(k)), name(k)).toBe(circlePosition(k));
  });

  it('keyAtPosition desfaz circlePosition nos dois modos', () => {
    for (const mode of ['maior', 'menor'] as const) {
      for (let p = 0; p < 12; p++) expect(circlePosition(keyAtPosition(p, mode))).toBe(p);
    }
    expect(keyAtPosition(8, 'maior')).toEqual(key('Ab'));
    expect(keyAtPosition(3, 'menor')).toEqual(key('F#', 'menor'));
  });
});

describe('keySignature', () => {
  it.each([
    ['A', 'Fá♯ Dó♯ Sol♯'],
    ['Eb', 'Si♭ Mi♭ Lá♭'],
    ['C', ''],
    ['F', 'Si♭'],
    ['Gb', 'Si♭ Mi♭ Lá♭ Ré♭ Sol♭ Dó♭'],
    ['C#', 'Fá♯ Dó♯ Sol♯ Ré♯ Lá♯ Mi♯ Si♯'],
  ])('%s maior: %s', (tonic, expected) => {
    expect(signature(key(tonic))).toBe(expected);
  });

  it('em todo tom: tantas notas quantos acidentes, e só as alteradas da escala', () => {
    for (const k of ALL_KEYS) {
      const altered = scaleNotes(k.tonic, k.mode).filter((n) => n.alt !== 0).map(notePt);
      expect(keySignature(k), name(k)).toHaveLength(keyAccidentalCount(k.tonic, k.mode));
      expect(keySignature(k).map(notePt).sort(), name(k)).toEqual(altered.sort());
    }
  });
});

describe('relativeKey', () => {
  it('na grafia da armadura', () => {
    expect(relativeKey(key('A'))).toEqual(key('F#', 'menor'));
    expect(relativeKey(key('F#', 'menor'))).toEqual(key('A'));
    expect(relativeKey(key('F#'))).toEqual(key('D#', 'menor'));
    expect(relativeKey(key('Gb'))).toEqual(key('Eb', 'menor'));
  });

  it('ida e volta em todo tom', () => {
    for (const k of ALL_KEYS) expect(relativeKey(relativeKey(k)), name(k)).toEqual(k);
  });
});

describe('circleSectors', () => {
  const sector = (selected: KeyRef, position: number, mode: Mode) =>
    circleSectors(selected).find((s) => s.position === position && s.mode === mode)!;

  it('24 setores: os maiores e depois os menores, por posição', () => {
    const sectors = circleSectors(key('C'));
    expect(sectors.map((s) => `${s.mode} ${s.position}`)).toEqual(
      ['maior', 'menor'].flatMap((m) => Array.from({ length: 12 }, (_, p) => `${m} ${p}`)),
    );
  });

  it('Dó maior: os seis graus e as duas grafias da posição 6', () => {
    const degrees = circleSectors(key('C')).filter((s) => s.degree);
    expect(Object.fromEntries(degrees.map((s) => [s.labels.join(), s.degree]))).toEqual({
      C: 'I', G: 'V', F: 'IV', Am: 'vi', Em: 'iii', Dm: 'ii',
    });
    expect(sector(key('C'), 6, 'maior').labels).toEqual(['F♯', 'G♭']);
    expect(sector(key('C'), 6, 'menor').labels).toEqual(['D♯m', 'E♭m']);
  });

  it('os vizinhos seguem a grafia do tom escolhido', () => {
    expect(sector(key('Db'), 6, 'maior')).toMatchObject({ labels: ['G♭'], degree: 'IV', key: key('Gb') });
    expect(sector(key('B'), 6, 'maior')).toMatchObject({ labels: ['F♯'], degree: 'V', key: key('F#') });
  });

  it('vizinho com mais de 7 acidentes: o rótulo é do acorde, o clique vai para um tom que existe', () => {
    expect(sector(key('C#'), 8, 'maior')).toMatchObject({ labels: ['G♯'], degree: 'V', key: key('Ab') });
    expect(sector(key('Ab', 'menor'), 4, 'maior')).toMatchObject({ labels: ['F♭'], degree: 'VI', key: key('E') });
  });

  it('chordRoot é a raiz do acorde, na grafia do rótulo, ou null fora do campo', () => {
    expect(sector(key('C#'), 8, 'maior').chordRoot).toEqual(parseNote('G#'));
    expect(sector(key('C'), 0, 'menor').chordRoot).toEqual(parseNote('A'));
    expect(sector(key('C'), 6, 'maior').chordRoot).toBeNull();
    for (const k of ALL_KEYS) {
      for (const s of circleSectors(k)) {
        const label = s.chordRoot && chordSymbol(s.chordRoot, s.mode);
        expect(label, name(k)).toBe(s.degree ? s.labels[0] : null);
      }
    }
  });

  it('em todo tom: 6 graus que batem com diatonicChords, e todo clique dá um tom válido da posição', () => {
    for (const k of ALL_KEYS) {
      const sectors = circleSectors(k);
      const expected = diatonicChords(k.tonic, k.mode, 'triades')
        .filter((c) => c.quality !== 'dim')
        .map((c) => `${chordSymbol(c.root, c.quality)} ${formatDegree(c.token)}`);
      const actual = sectors.filter((s) => s.degree).map((s) => `${s.labels.join('/')} ${s.degree}`);
      expect(actual, name(k)).toHaveLength(6);
      expect(actual.sort(), name(k)).toEqual(expected.sort());
      for (const s of sectors) {
        expect(circlePosition(s.key), name(k)).toBe(s.position);
        expect(s.key.mode).toBe(s.mode);
        expect(keyAccidentalCount(s.key.tonic, s.mode)).toBeLessThanOrEqual(7);
      }
      const chosen = sectors.find((s) => s.position === circlePosition(k) && s.mode === k.mode)!;
      expect(chosen.key, name(k)).toEqual(k);
    }
  });
});

describe('nextAngle', () => {
  it('vai pelo caminho mais curto, também entre Fá e Dó', () => {
    expect(nextAngle(-330, 0)).toBe(-360);
    expect(nextAngle(0, 11)).toBe(30);
    expect(nextAngle(30, 0)).toBe(0);
    expect(nextAngle(-720, 1)).toBe(-750);
  });

  it('de qualquer posição a qualquer outra: chega ao topo e gira no máximo 180°', () => {
    for (let from = 0; from < 12; from++) {
      for (let to = 0; to < 12; to++) {
        const start = nextAngle(0, from);
        const end = nextAngle(start, to);
        expect(Math.abs(end - start)).toBeLessThanOrEqual(180);
        expect(Math.abs(end + 30 * to) % 360).toBe(0);
      }
    }
  });
});
