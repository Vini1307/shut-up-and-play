import { describe, expect, it } from 'vitest';
import { cueFor, gestureChord, type GestureCue } from '../../../src/maestro/chords';
import { parseNote, toPitchClass } from '../../../src/theory/notes';
import { degreeToChord, type Mode } from '../../../src/theory/keys';

const C = parseNote('C')!;
const A = parseNote('A')!;
const g = (degree: GestureCue['degree'], tilted: boolean, kind: GestureCue['kind']) => ({ degree, tilted, kind });

describe('gestureChord em Dó maior', () => {
  it.each([
    [g(1, false, 'triades'), 'C'],
    [g(1, true, 'triades'), 'Cm'],
    [g(3, true, 'tetrades'), 'E7'],
    [g(4, false, 'tetrades'), 'F7M'],
    [g(5, true, 'tetrades'), 'Gm7'],
    [g(7, false, 'triades'), 'Bdim'],
    [g(7, true, 'triades'), 'Bdim'],
  ])('%j = %s', (cue, symbol) => {
    expect(gestureChord(cue, C, 'maior').symbol).toBe(symbol);
  });

  it('a inclinação das tétrades: maj7 vira m7, m7 vira 7, 7 vira m7, meio-diminuto não muda', () => {
    const q = (d: GestureCue['degree'], tilted: boolean) => gestureChord(g(d, tilted, 'tetrades'), C, 'maior').quality;
    expect(q(1, true)).toBe('m7');
    expect(q(2, true)).toBe('7');
    expect(q(5, true)).toBe('m7');
    expect(q(7, true)).toBe('m7b5');
    expect(q(7, false)).toBe('m7b5');
  });

  it('traz a raiz, a qualidade e o grau em romano', () => {
    const c = gestureChord(g(5, false, 'tetrades'), C, 'maior');
    expect(c).toMatchObject({ symbol: 'G7', quality: '7', degree: 'V7' });
    expect(c.root).toEqual({ letter: 'G', alt: 0 });
    expect(gestureChord(g(3, true, 'tetrades'), C, 'maior').degree).toBe('III7');
    expect(gestureChord(g(1, true, 'triades'), C, 'maior').degree).toBe('i');
  });
});

describe('gestureChord em Lá menor', () => {
  it('5 reto = Em, inclinado = E', () => {
    expect(gestureChord(g(5, false, 'triades'), A, 'menor').symbol).toBe('Em');
    expect(gestureChord(g(5, true, 'triades'), A, 'menor').symbol).toBe('E');
  });
});

describe('cueFor', () => {
  const kinds = ['triades', 'tetrades'] as const;
  const degrees = [1, 2, 3, 4, 5, 6, 7] as const;
  for (const mode of ['maior', 'menor'] as Mode[]) {
    const tonic = mode === 'maior' ? C : A;
    it(`desfaz gestureChord: 7 graus x 2 tipos x inclinação, em ${mode}`, () => {
      for (const kind of kinds) {
        for (const degree of degrees) {
          for (const tilted of [false, true]) {
            const chord = gestureChord({ degree, tilted, kind }, tonic, mode);
            const cue = cueFor(chord.degree, tonic, mode);
            expect(cue, `${kind} ${degree} ${tilted}`).not.toBeNull();
            const back = gestureChord(cue!, tonic, mode);
            expect(back.symbol).toBe(chord.symbol);
            expect(cue!.kind).toBe(kind);
            // a versão reta é a preferida
            if (back.quality === gestureChord({ degree, tilted: false, kind }, tonic, mode).quality) {
              expect(cue!.tilted).toBe(false);
            }
          }
        }
      }
    });
  }

  it('o Royal Road inteiro (IV7M V7 iii7 vi7) tem gesto', () => {
    expect([...['IV7M', 'V7', 'iii7', 'vi7']].map((t) => cueFor(t, C, 'maior'))).toEqual([
      g(4, false, 'tetrades'),
      g(5, false, 'tetrades'),
      g(3, false, 'tetrades'),
      g(6, false, 'tetrades'),
    ]);
  });

  it('III7 é o grau 3 inclinado; bVII não tem gesto', () => {
    expect(cueFor('III7', C, 'maior')).toEqual(g(3, true, 'tetrades'));
    expect(cueFor('bVII', C, 'maior')).toBeNull();
    expect(cueFor('xyz', C, 'maior')).toBeNull();
  });

  it('acha pela altura da tônica e pela qualidade, não pelo nome do grau', () => {
    const e = degreeToChord('III7', C, 'maior')!;
    expect(toPitchClass(e.root)).toBe(4);
    expect(cueFor('V', A, 'menor')).toEqual(g(5, true, 'triades'));
  });
});
