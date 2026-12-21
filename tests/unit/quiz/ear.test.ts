import { describe, expect, it } from 'vitest';
import { buildEarQuiz, earIntervalQuestion, earOptionLabel } from '../../../src/quiz/ear';
import { makeRng } from '../../../src/quiz/rng';
import { EAR_PRESETS, earItemIds, type EarMode, type EarOptions, type EarSound } from '../../../src/lib/earTraining';
import { INTERVALS } from '../../../src/theory';
import { midisOf } from './audio';

const SOUNDS: EarSound[] = ['subindo', 'descendo', 'juntas'];

function cases(): EarOptions[] {
  const out: EarOptions[] = [];
  for (const mode of ['intervalos', 'acordes'] as EarMode[]) {
    for (const p of EAR_PRESETS[mode]) {
      for (const sound of mode === 'intervalos' ? SOUNDS : (['subindo'] as EarSound[])) {
        out.push({ mode, items: [...p.items], sound });
      }
    }
  }
  return out;
}

describe('earIntervalQuestion', () => {
  it('Lá♭ + segunda menor explica Sol♯ → Lá, não Lá → Lá', () => {
    const o: EarOptions = { mode: 'intervalos', items: ['segunda-menor', 'segunda-maior'], sound: 'subindo' };
    const q = earIntervalQuestion(o, 'segunda-menor', 56); // 56 = Lá♭3
    expect(q.explanation).toBe('Segunda menor: 1 semitom, de Sol♯ a Lá.');
  });
});

describe('buildEarQuiz', () => {
  it('propriedades gerais, sementes 1 a 100', () => {
    for (const o of cases()) {
      const canon = earItemIds(o.mode).filter((i) => o.items.includes(i));
      for (let seed = 1; seed <= 100; seed++) {
        const qs = buildEarQuiz(o, 10, makeRng(seed));
        expect(qs).toHaveLength(10);
        expect(new Set(qs.map((q) => q.id)).size).toBe(10);
        for (const q of qs) {
          expect(q.options.map((x) => x.value)).toEqual(canon);
          expect(q.options.map((x) => x.value)).toContain(q.answer);
          expect(q.audio).toBeDefined();
          expect(Object.keys(q.optionAudio!).sort()).toEqual([...canon].sort());
          expect(q.optionAudio![q.answer]).toEqual(q.audio);
          if (o.mode === 'intervalos') {
            const semis = INTERVALS.find((i) => i.id === q.answer)!.semitones;
            const m = midisOf(q.audio);
            expect(Math.abs(m[1]! - m[0]!)).toBe(semis);
            expect(q.audio!.mode).toBe(o.sound === 'juntas' ? 'together' : 'sequence');
            const low = Math.min(...m);
            expect(low).toBeGreaterThanOrEqual(45);
            expect(low).toBeLessThanOrEqual(60);
            if (o.sound === 'descendo') expect(m[0]).toBeGreaterThan(m[1]!);
            else expect(m[0]).toBeLessThan(m[1]!);
            // cada opção parte da mesma nota
            for (const a of Object.values(q.optionAudio!)) expect(midisOf(a)[0]).toBe(m[0]);
          } else {
            expect(q.audio!.mode).toBe('together');
            const root = midisOf(q.audio)[0]!;
            expect(root).toBeGreaterThanOrEqual(48);
            expect(root).toBeLessThanOrEqual(59);
            for (const a of Object.values(q.optionAudio!)) expect(midisOf(a)[0]).toBe(root);
          }
        }
        for (let i = 3; i < qs.length; i++) {
          const run = qs.slice(i - 3, i + 1).map((q) => q.answer);
          expect(new Set(run).size).toBeGreaterThan(1);
        }
      }
    }
  });

  it('descendo: nada abaixo da Mi grave, com 10 perguntas diferentes para qualquer par e para todos', () => {
    const ids = [...earItemIds('intervalos')];
    const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => [a, b]));
    let lowest = Infinity;
    for (const items of [...pairs, ids]) {
      const widest = Math.max(...INTERVALS.filter((i) => items.includes(i.id)).map((i) => i.semitones));
      for (let seed = 1; seed <= 100; seed++) {
        const qs = buildEarQuiz({ mode: 'intervalos', items, sound: 'descendo' }, 10, makeRng(seed));
        expect(new Set(qs.map((q) => q.id)).size).toBe(10);
        for (const q of qs) {
          const [high, low] = midisOf(q.audio) as [number, number];
          expect(low).toBeGreaterThanOrEqual(45);
          expect(low).toBeLessThanOrEqual(60);
          const all = [q.audio!, ...Object.values(q.optionAudio!)].flatMap(midisOf);
          expect(Math.min(...all)).toBe(high - widest);
          lowest = Math.min(lowest, ...all);
        }
      }
    }
    // o limite é alcançado: não sobe mais do que precisa
    expect(lowest).toBe(40);
  });

  it('acordes saem de chordNotes, em posição fechada', () => {
    const find = (item: string, root: number) => {
      for (let seed = 1; seed < 2000; seed++) {
        for (const q of buildEarQuiz({ mode: 'acordes', items: ['maior', 'menor', 'dim', 'aum', '7', '7m', 'm7', 'm7b5'], sound: 'subindo' }, 10, makeRng(seed))) {
          if (q.answer === item && midisOf(q.audio)[0] === root) return midisOf(q.audio);
        }
      }
      return null;
    };
    expect(find('7', 48)).toEqual([48, 52, 55, 58]);
    expect(find('m7b5', 48)).toEqual([48, 51, 54, 58]);
    expect(find('aum', 48)).toEqual([48, 52, 56]);
  });

  it('descendo ancora as opções na nota aguda', () => {
    const [q] = buildEarQuiz({ mode: 'intervalos', items: ['quinta-justa', 'oitava'], sound: 'descendo' }, 1, makeRng(3));
    const high = midisOf(q!.audio)[0]!;
    expect(midisOf(q!.optionAudio!['quinta-justa'])).toEqual([high, high - 7]);
    expect(midisOf(q!.optionAudio!['oitava'])).toEqual([high, high - 12]);
  });

  it('explicações', () => {
    const iv = buildEarQuiz({ mode: 'intervalos', items: ['segunda-menor', 'oitava'], sound: 'subindo' }, 10, makeRng(5));
    for (const q of iv) expect(q.explanation).toMatch(/^[^:]+: (1 semitom|\d+ semitons), de \S+ a \S+\.$/);
    expect(iv.some((q) => q.explanation.includes('1 semitom,'))).toBe(true);
    const dj = buildEarQuiz({ mode: 'intervalos', items: ['segunda-menor', 'oitava'], sound: 'juntas' }, 1, makeRng(5));
    expect(dj[0]!.explanation).toMatch(/^[^:]+: (1 semitom|\d+ semitons), \S+ e \S+\.$/);
    const ch = buildEarQuiz({ mode: 'acordes', items: ['m7', 'maior'], sound: 'subindo' }, 10, makeRng(8));
    const m7 = ch.find((q) => q.answer === 'm7');
    if (m7) expect(m7.explanation).toMatch(/^\S+ menor com sétima: \S+, \S+, \S+ e \S+\.$/);
  });

  it('explicação exata do exemplo (descendo, Lá e Mi)', () => {
    for (let seed = 1; seed < 3000; seed++) {
      const q = buildEarQuiz({ mode: 'intervalos', items: ['quinta-justa', 'oitava'], sound: 'descendo' }, 1, makeRng(seed))[0]!;
      if (q.answer === 'quinta-justa' && midisOf(q.audio)[1] === 57) {
        expect(q.explanation).toBe('Quinta justa: 7 semitons, de Mi a Lá.');
        return;
      }
    }
    throw new Error('exemplo não encontrado');
  });

  it('rótulos e prompts', () => {
    expect(earOptionLabel('intervalos', 'quinta-justa')).toBe('Quinta justa');
    expect(earOptionLabel('acordes', 'maior')).toBe('Maior');
    expect(earOptionLabel('acordes', 'menor')).toBe('Menor');
    expect(earOptionLabel('acordes', 'dim')).toBe('Diminuto');
    expect(earOptionLabel('acordes', 'aum')).toBe('Aumentado');
    expect(earOptionLabel('acordes', '7')).toBe('Com sétima (7)');
    expect(earOptionLabel('acordes', '7m')).toBe('Sétima maior (7M)');
    expect(earOptionLabel('acordes', 'm7')).toBe('Menor com sétima (m7)');
    expect(earOptionLabel('acordes', 'm7b5')).toBe('Meio-diminuto (m7♭5)');
    const i = buildEarQuiz({ mode: 'intervalos', items: ['oitava', 'tritono'], sound: 'subindo' }, 1, makeRng(1))[0]!;
    expect(i.prompt).toBe('Que intervalo é este?');
    const c = buildEarQuiz({ mode: 'acordes', items: ['maior', 'menor'], sound: 'subindo' }, 1, makeRng(1))[0]!;
    expect(c.prompt).toBe('Que tipo de acorde é este?');
  });

  it('lança com menos de 2 itens', () => {
    expect(() => buildEarQuiz({ mode: 'intervalos', items: ['oitava'], sound: 'subindo' }, 5, makeRng(1))).toThrow();
  });

  it('é determinístico', () => {
    const o: EarOptions = { mode: 'acordes', items: ['maior', 'menor', '7'], sound: 'subindo' };
    expect(buildEarQuiz(o, 10, makeRng(9))).toEqual(buildEarQuiz(o, 10, makeRng(9)));
  });
});
