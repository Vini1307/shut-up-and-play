import { describe, expect, it } from 'vitest';
import {
  INTERVALS,
  ROOTS,
  TUNINGS,
  getTuning,
  intervalNote,
  intervalShapes,
  spelledInterval,
  noteSymbol,
  parseNote,
  toPitchClass,
  type SpelledNote,
  type Tuning,
} from '../../../src/theory';

const n = (s: string): SpelledNote => parseNote(s)!;
const std = getTuning('padrao')!;
const sym = (root: string, id: Parameters<typeof intervalNote>[1]) => noteSymbol(intervalNote(n(root), id));

describe('INTERVALS', () => {
  it('tem os 12 intervalos de 1 a 12 semitons', () => {
    expect(INTERVALS.map((i) => i.semitones)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(INTERVALS.map((i) => i.short)).toEqual([
      '2m', '2M', '3m', '3M', '4J', '4aum/5dim', '5J', '6m', '6M', '7m', '7M', '8ª',
    ]);
  });
});

describe('intervalNote', () => {
  it('a partir de Lá', () => {
    expect(sym('A', 'segunda-menor')).toBe('B♭');
    expect(sym('A', 'terca-menor')).toBe('C');
    expect(sym('A', 'terca-maior')).toBe('C♯');
    expect(sym('A', 'quarta-justa')).toBe('D');
    expect(sym('A', 'tritono')).toBe('E♭');
    expect(sym('A', 'quinta-justa')).toBe('E');
    expect(sym('A', 'setima-menor')).toBe('G');
    expect(sym('A', 'oitava')).toBe('A');
  });
  it('grafia: E♯ e B♯ ficam; dobrados são simplificados', () => {
    expect(sym('F#', 'setima-maior')).toBe('E♯');
    expect(sym('C#', 'terca-maior')).toBe('E♯');
    expect(sym('Ab', 'tritono')).toBe('D');
  });
  it('12 raízes × 12 intervalos: sem dobrado e com a altura certa', () => {
    for (const r of ROOTS) {
      for (const i of INTERVALS) {
        const t = intervalNote(r.note, i.id);
        expect(Math.abs(t.alt)).toBeLessThan(2);
        expect(toPitchClass(t)).toBe((toPitchClass(r.note) + i.semitones) % 12);
      }
    }
  });
});

describe('spelledInterval: a letra da nota tem de bater com o intervalo', () => {
  it('Lá♭ + segunda menor: a tônica vira Sol♯ e a nota é Lá (não Lá → Lá)', () => {
    const { root, target } = spelledInterval(n('Ab'), 'segunda-menor');
    expect([noteSymbol(root), noteSymbol(target)]).toEqual(['G♯', 'A']);
    expect(spelledInterval(n('Ab'), 'segunda-maior')).toEqual({ root: n('Ab'), target: n('Bb') });
  });
  it('12 raízes × 12 intervalos: a letra segue o intervalo (tritono: 4ª ou 5ª diminuta)', () => {
    const letterSteps: Record<string, number[]> = {
      'segunda-menor': [1], 'segunda-maior': [1], 'terca-menor': [2], 'terca-maior': [2],
      'quarta-justa': [3], tritono: [3, 4], 'quinta-justa': [4], 'sexta-menor': [5], 'sexta-maior': [5],
      'setima-menor': [6], 'setima-maior': [6], oitava: [0],
    };
    const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
    for (const r of ROOTS) {
      for (const i of INTERVALS) {
        const { root, target } = spelledInterval(r.note, i.id);
        expect(Math.abs(target.alt)).toBeLessThan(2);
        expect(Math.abs(root.alt)).toBeLessThan(2);
        const steps = (LETTERS.indexOf(target.letter) - LETTERS.indexOf(root.letter) + 7) % 7;
        expect(letterSteps[i.id], `${noteSymbol(root)} ${i.id}`).toContain(steps);
        expect(toPitchClass(target)).toBe((toPitchClass(root) + i.semitones) % 12);
      }
    }
  });
});

describe('intervalShapes', () => {
  it('Lá 5J na afinação padrão', () => {
    const [s1, s2] = intervalShapes(std, n('A'), 'quinta-justa');
    expect(s1).toMatchObject({ rootString: 0, rootFret: 5, rootMidi: 45, label: 'Tônica na corda 6' });
    expect(s1!.targets.map((t) => [t.string, t.fret, t.text])).toEqual([
      [1, 7, 'Corda 5, casa 7: 2 casas à frente'],
      [2, 2, 'Corda 4, casa 2: 3 casas atrás'],
      [0, 12, 'Mesma corda, casa 12: 7 casas à frente'],
    ]);
    expect(s1!.targets.find((t) => t.string === 2)).toMatchObject({ fretOffset: -3, stringOffset: 2, midi: 52 });
    expect(s2).toMatchObject({ rootString: 1, rootFret: 0, label: 'Tônica na corda 5' });
    expect(s2!.targets.map((t) => [t.string, t.fret])).toEqual([
      [2, 2],
      [1, 7],
    ]);
  });
  it('corda Si: a 5J de Sol para a corda seguinte fica 3 casas à frente', () => {
    const t: Tuning = { ...std, strings: [55, 59, 64] };
    const [s1] = intervalShapes(t, n('G'), 'quinta-justa');
    expect(s1!.rootFret).toBe(0);
    expect(s1!.targets.find((x) => x.string === 1)!.fret).toBe(3);
  });
  it('Lá 8ª, desenho 1, inclui a corda 4, casa 7', () => {
    const [s1] = intervalShapes(std, n('A'), 'oitava');
    expect(s1!.targets.some((t) => t.string === 2 && t.fret === 7)).toBe(true);
  });
  it('tônica em corda solta (Mi 5J): sem casa negativa e braço começa em 0', () => {
    const [s1] = intervalShapes(std, n('E'), 'quinta-justa');
    expect(s1!.rootFret).toBe(0);
    expect(s1!.targets.every((t) => t.fret >= 0)).toBe(true);
    expect(s1!.frets.from).toBe(0);
  });
  it('textos no singular e "na mesma casa"', () => {
    const [s1] = intervalShapes(std, n('E'), 'segunda-menor');
    expect(s1!.targets.at(-1)!.text).toBe('Mesma corda, casa 1: 1 casa à frente');
    const [a] = intervalShapes(std, n('A'), 'quarta-justa');
    expect(a!.targets.find((t) => t.string === 1)!.text).toBe('Corda 5, casa 5: na mesma casa');
  });
  it('7 cordas: rótulos corda 7 e 6', () => {
    const t = getTuning('7-cordas-padrao')!;
    expect(intervalShapes(t, n('A'), 'quinta-justa').map((s) => s.label)).toEqual([
      'Tônica na corda 7',
      'Tônica na corda 6',
    ]);
  });
  it.each(TUNINGS.map((t) => [t.id, t] as const))('invariantes em %s', (_id, tuning) => {
    for (const r of ROOTS) {
      for (const i of INTERVALS) {
        const shapes = intervalShapes(tuning, r.note, i.id);
        expect(shapes).toHaveLength(2);
        for (const sh of shapes) {
          expect(sh.rootFret).toBeGreaterThanOrEqual(0);
          expect(sh.rootFret).toBeLessThanOrEqual(11);
          expect(sh.targets.length).toBeGreaterThan(0);
          for (const t of sh.targets) {
            expect(t.fret).toBeGreaterThanOrEqual(0);
            expect(t.fret).toBeLessThanOrEqual(24);
            expect(t.midi).toBe(sh.rootMidi + i.semitones);
            expect(tuning.strings[t.string]! + t.fret).toBe(t.midi);
          }
          for (const f of [sh.rootFret, ...sh.targets.map((t) => t.fret)]) {
            expect(sh.frets.from).toBeLessThanOrEqual(f);
            expect(sh.frets.to).toBeGreaterThanOrEqual(f);
          }
        }
      }
    }
  });
});
