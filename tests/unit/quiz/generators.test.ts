import { describe, expect, it } from 'vitest';
import {
  QUIZ_IDS,
  buildQuiz,
  fifthQuestion,
  fretNoteQuestion,
  semitonesQuestion,
  stepAboveQuestion,
} from '../../../src/quiz/generators';
import { makeRng } from '../../../src/quiz/rng';
import type { QuizQuestion } from '../../../src/quiz/types';
import { midisOf } from './audio';

const answerLabel = (q: QuizQuestion) => q.options.find((o) => o.value === q.answer)?.label;

describe('makeRng', () => {
  it('é determinístico pela semente', () => {
    const a = makeRng(42);
    const b = makeRng(42);
    const sa = Array.from({ length: 20 }, () => a());
    const sb = Array.from({ length: 20 }, () => b());
    expect(sa).toEqual(sb);
    expect(sa.every((x) => x >= 0 && x < 1)).toBe(true);
    expect(new Set(sa).size).toBe(20);
  });
});

describe('buildQuiz: propriedades em 200 sementes', () => {
  for (const id of QUIZ_IDS) {
    it(id, () => {
      for (let seed = 1; seed <= 200; seed++) {
        const qs = buildQuiz(id, 10, makeRng(seed));
        expect(qs).toHaveLength(10);
        expect(new Set(qs.map((q) => q.id)).size).toBe(10);
        for (const q of qs) {
          expect(q.options.length).toBeGreaterThanOrEqual(2);
          expect(q.options.length).toBeLessThanOrEqual(4);
          expect(new Set(q.options.map((o) => o.value)).size).toBe(q.options.length);
          expect(new Set(q.options.map((o) => o.label)).size).toBe(q.options.length);
          expect(q.options.map((o) => o.value)).toContain(q.answer);
          expect(q.prompt.length).toBeGreaterThan(0);
          expect(q.explanation.length).toBeGreaterThan(0);
          if (id.endsWith('ouvido')) {
            expect(q.audio).toBeDefined();
            const sounds = q.audio!.mode === 'chords' ? q.audio!.chords : q.audio!.midis;
            expect(sounds.length).toBeGreaterThanOrEqual(2);
          } else {
            expect(q.audio).toBeUndefined();
          }
          if (q.tab) {
            expect(q.tab.fret).toBeGreaterThanOrEqual(0);
            expect(q.tab.fret).toBeLessThanOrEqual(12);
          }
        }
        if (id === 'n0-teoria') {
          const tabs = qs.filter((q) => q.tab);
          expect(tabs.length).toBeGreaterThan(0);
          expect(tabs.length).toBeLessThan(10);
          for (const q of tabs) {
            expect(q.prompt).toBe('Que corda e que casa a tab pede?');
            expect(q.options).toHaveLength(4);
            expect(answerLabel(q)).toBe(`Corda ${q.tab!.string}, casa ${q.tab!.fret}`);
          }
          for (const q of qs.filter((x) => !x.tab)) {
            expect(q.options).toHaveLength(4);
            expect(q.options.every((o) => /^[A-G]$/.test(o.label))).toBe(true);
          }
        }
        if (id === 'n0-ouvido') {
          for (const q of qs) {
            const [a, b] = midisOf(q.audio) as [number, number];
            expect(q.audio!.mode).toBe('sequence');
            expect(a).not.toBe(b);
            for (const m of [a, b]) {
              expect(m).toBeGreaterThanOrEqual(45);
              expect(m).toBeLessThanOrEqual(72);
            }
            const d = Math.abs(b - a);
            expect(d).toBeGreaterThanOrEqual(2);
            expect(d).toBeLessThanOrEqual(12);
            expect(q.answer).toBe(b > a ? 'aguda' : 'grave');
          }
        }
        if (id === 'n1-ouvido') {
          for (const q of qs) {
            const m = midisOf(q.audio);
            expect(q.audio!.mode).toBe('together');
            expect(m).toHaveLength(3);
            expect(m[0]).toBeGreaterThanOrEqual(48);
            expect(m[0]).toBeLessThanOrEqual(59);
            const iv = [m[1]! - m[0]!, m[2]! - m[1]!];
            expect(iv).toEqual(q.answer === 'maior' ? [4, 3] : [3, 4]);
          }
        }
        if (id === 'n2-ouvido') {
          for (const q of qs) {
            const [a, b] = midisOf(q.audio) as [number, number];
            expect(q.audio!.mode).toBe('sequence');
            expect(q.options).toHaveLength(3);
            const d = b - a;
            expect([0, 7, 12]).toContain(d);
            expect(q.answer).toBe({ 0: 'unissono', 7: 'quinta', 12: 'oitava' }[d]);
          }
        }
        if (id === 'n2-teoria') {
          const fretQs = qs.filter((q) => q.prompt.startsWith('Que nota está na corda'));
          expect(fretQs.length).toBeGreaterThan(0);
          expect(fretQs.length).toBeLessThan(10);
          for (const q of qs) {
            expect(q.options).toHaveLength(4);
            expect(q.timeLimitMs).toBe(fretQs.includes(q) ? 5000 : undefined);
          }
        }
        if (id === 'n1-teoria') {
          for (const q of qs) expect(q.options).toHaveLength(4);
        }
      }
    });
  }

  it('id desconhecido lança', () => {
    expect(() => buildQuiz('nada', 10, makeRng(1))).toThrow(Error);
  });
});

describe('casos fixos', () => {
  const rng = makeRng(7);

  it('casa no braço', () => {
    expect(answerLabel(fretNoteQuestion(6, 3, rng))).toBe('G');
    expect(answerLabel(fretNoteQuestion(5, 1, rng))).toBe('A♯/B♭');
    expect(answerLabel(fretNoteQuestion(5, 12, rng))).toBe('A');
    const q = fretNoteQuestion(6, 3, rng);
    expect(q.prompt).toBe('Que nota está na corda 6, casa 3?');
    expect(q.timeLimitMs).toBe(5000);
    expect(q.explanation).toBe('Da casa 0 à 3 na corda 6: Mi, Fá, Fá♯, Sol.');
  });

  it('5ª', () => {
    expect(answerLabel(fifthQuestion('B', rng))).toBe('F♯');
    expect(answerLabel(fifthQuestion('A', rng))).toBe('E');
    expect(fifthQuestion('A', rng).prompt).toBe('Qual é a 5ª de Lá (A)?');
  });

  it('semitons', () => {
    const q = semitonesQuestion('E', 'G', rng);
    expect(q.answer).toBe('3');
    expect(q.prompt).toBe('Quantos semitons de Mi (E) a Sol (G)?');
  });

  it('tom e meio tom acima', () => {
    const q = stepAboveQuestion('B', 2, rng);
    expect(answerLabel(q)).toBe('C♯');
    expect(q.prompt).toBe('Qual nota fica 1 tom acima de Si (B)?');
    const h = stepAboveQuestion('E', 1, rng);
    expect(answerLabel(h)).toBe('F');
    expect(h.prompt).toBe('Qual nota fica meio tom acima de Mi (E)?');
  });
});
