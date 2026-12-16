import { describe, expect, it } from 'vitest';
import { QUIZ_IDS, buildQuiz } from '../../../src/quiz/generators';
import {
  LEVEL_567_MAKERS,
  MODE_TONICS,
  andalusianQuestion,
  borrowedChordQuestion,
  cagedQuestion,
  characteristicQuestion,
  harmonicChangeQuestion,
  modeParentQuestion,
  modulationQuestion,
  phrygianDiffQuestion,
  phrygianSourceQuestion,
  scaleEarQuestion,
  secondaryDominantQuestion,
  tetradDegreeQuestion,
  tetradNotesQuestion,
} from '../../../src/quiz/levels567';
import { makeRng } from '../../../src/quiz/rng';
import type { QuizQuestion } from '../../../src/quiz/types';
import {
  chordNotes,
  parseChordSymbol,
  parseNote,
  scaleNotes,
  toPitchClass,
  tonalName,
  type SpelledNote,
} from '../../../src/theory';
import { chordsOf, midisOf } from './audio';

const rng = makeRng(11);
const n = (s: string): SpelledNote => parseNote(s)!;
const answerLabel = (q: QuizQuestion) => q.options.find((o) => o.value === q.answer)!.label;
const labels = (q: QuizQuestion) => q.options.map((o) => o.label);
const samePcAs = (a: SpelledNote, b: SpelledNote) => toPitchClass(a) === toPitchClass(b);
const sentences = (s: string) => s.split(/(?<=[.!?])\s+/).filter(Boolean);

const pcs = (midis: number[]) => [...new Set(midis.map((m) => m % 12))].sort((a, b) => a - b);
const chordPcs = (symbol: string) => {
  const c = parseChordSymbol(symbol)!;
  return pcs(chordNotes(c.root, c.quality).map(toPitchClass));
};

const IDS = ['n5-teoria', 'n5-ouvido', 'n6-teoria', 'n6-ouvido', 'n7-teoria', 'n7-ouvido'] as const;
const TYPES: Record<(typeof IDS)[number], number> = {
  'n5-teoria': 3,
  'n5-ouvido': 1,
  'n6-teoria': 4,
  'n6-ouvido': 2,
  'n7-teoria': 4,
  'n7-ouvido': 2,
};

describe('níveis 5 a 7: propriedades em 200 sementes', { timeout: 60_000 }, () => {
  it('os 6 quizzes estão registrados e têm os tipos de pergunta do critério', () => {
    for (const id of IDS) {
      expect(QUIZ_IDS).toContain(id);
      expect(LEVEL_567_MAKERS[id]).toHaveLength(TYPES[id]);
    }
  });

  for (const id of IDS) {
    it(`${id}: 10 perguntas sem repetição, 1 resposta certa, opções diferentes`, () => {
      for (let seed = 1; seed <= 200; seed++) {
        const qs = buildQuiz(id, 10, makeRng(seed));
        expect(qs).toHaveLength(10);
        expect(new Set(qs.map((q) => q.id)).size).toBe(10);
        for (const q of qs) {
          const where = `${q.prompt} | ${labels(q).join(' | ')}`;
          expect(q.options.length, where).toBeGreaterThanOrEqual(2);
          expect(q.options.length, where).toBeLessThanOrEqual(4);
          expect(new Set(q.options.map((o) => o.value)).size, where).toBe(q.options.length);
          expect(new Set(q.options.map((o) => o.label)).size, where).toBe(q.options.length);
          expect(q.options.filter((o) => o.value === q.answer), where).toHaveLength(1);
          expect(labels(q).join(' ') + q.prompt + q.explanation, where).not.toMatch(/𝄪|𝄫/u);
          expect(sentences(q.explanation).length, q.explanation).toBeLessThanOrEqual(2);
          if (id.endsWith('ouvido')) {
            expect(q.audio).toBeDefined();
            if (q.optionAudio) expect(q.optionAudio[q.answer]).toEqual(q.audio);
          } else {
            expect(q.audio).toBeUndefined();
          }
        }
      }
    });
  }

  it('tonalidades das perguntas têm no máximo 4 acidentes', () => {
    for (let seed = 1; seed <= 200; seed++) {
      for (const id of ['n5-teoria', 'n7-teoria', 'n7-ouvido'] as const) {
        for (const q of buildQuiz(id, 10, makeRng(seed))) {
          expect(q.prompt + q.explanation).not.toMatch(/Si maior|Fá♯ maior|Ré♭ maior|Dó♯ maior|Sol♭ maior/);
        }
      }
    }
  });
});

describe('nível 5: teoria', () => {
  it('notas da tétrade', () => {
    const q = tetradNotesQuestion(n('C'), '7m', rng);
    expect(q.prompt).toBe('Quais são as notas de C7M?');
    expect(answerLabel(q)).toBe('Dó, Mi, Sol, Si');
    expect(labels(q).sort()).toEqual(['Dó, Mi, Sol, Si', 'Dó, Mi, Sol, Si♭', 'Dó, Mi♭, Sol, Si♭', 'Dó, Mi♭, Sol♭, Si♭'].sort());
    expect(answerLabel(tetradNotesQuestion(n('B'), 'm7b5', rng))).toBe('Si, Ré, Fá, Lá');
    expect(tetradNotesQuestion(n('B'), 'm7b5', rng).prompt).toBe('Quais são as notas de Bm7(♭5)?');
    expect(answerLabel(tetradNotesQuestion(n('G'), '7', rng))).toBe('Sol, Si, Ré, Fá');
    expect(answerLabel(tetradNotesQuestion(n('A'), 'm7', rng))).toBe('Lá, Dó, Mi, Sol');
    for (const seed of [1, 2, 3, 4, 5, 6, 7, 8]) {
      for (const q of buildQuiz('n5-teoria', 10, makeRng(seed))) expect(q.explanation).not.toMatch(/Mi♯|Si♯|Fá♭|Dó♭/);
    }
  });

  it('as 4 opções da tétrade nunca repetem as notas, em qualquer raiz', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const q of buildQuiz('n5-teoria', 10, makeRng(seed)).filter((x) => x.id.startsWith('n5t-notas'))) {
        const sets = q.options.map((o) => o.value.split(' ').map((s) => toPitchClass(parseNote(s)!)).sort().join());
        expect(new Set(sets).size).toBe(4);
      }
    }
  });

  it('acorde do grau no campo em tétrades', () => {
    const q = tetradDegreeQuestion(n('D'), 3, rng);
    expect(answerLabel(q)).toBe('F♯m7');
    expect(q.prompt).toContain('o iii (m7)?');
    expect(q.prompt).toContain('Ré maior');
    expect(answerLabel(tetradDegreeQuestion(n('C'), 1, rng))).toBe('C7M');
    expect(answerLabel(tetradDegreeQuestion(n('C'), 5, rng))).toBe('G7');
    expect(answerLabel(tetradDegreeQuestion(n('C'), 7, rng))).toBe('Bm7(♭5)');
    expect(tetradDegreeQuestion(n('C'), 7, rng).prompt).toContain('vii (m7♭5)');
  });

  it('o tipo do grau não entrega a resposta: outra opção tem o mesmo tipo', () => {
    const quality = (s: string) => parseChordSymbol(s)!.quality;
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab']) {
      for (const step of [1, 2, 3, 4, 5, 6, 7] as const) {
        for (let seed = 1; seed <= 40; seed++) {
          const q = tetradDegreeQuestion(n(tonic), step, makeRng(seed));
          expect(q.options.filter((o) => quality(o.value) === quality(q.answer)).length, labels(q).join()).toBeGreaterThanOrEqual(2);
          expect(new Set(q.options.map((o) => chordPcs(o.value).join())).size).toBe(4);
        }
      }
    }
  });

  it('forma do CAGED: na casa 3, Dó usa a forma de Lá', () => {
    const q = cagedQuestion('A', 3, rng);
    expect(q.prompt).toContain('casa 3');
    expect(q.prompt).toContain('Dó (C)');
    expect(answerLabel(q)).toBe('Forma de Lá (A)');
    expect(q.explanation).toBe('A forma de Lá (A) tem a tônica em Lá. Na casa 3, Lá sobe 3 semitons e vira Dó.');
    expect(q.options).toHaveLength(4);
    expect(answerLabel(cagedQuestion('E', 5, rng))).toBe('Forma de Mi (E)');
    expect(cagedQuestion('E', 5, rng).prompt).toContain('Lá (A)');
    expect(cagedQuestion('D', 2, rng).prompt).toContain('Mi (E)');
  });

  it('forma do CAGED: só uma forma dá a tônica naquela casa', () => {
    const rootPc = { C: 0, A: 9, G: 7, E: 4, D: 2 } as const;
    for (const shape of ['C', 'A', 'G', 'E', 'D'] as const) {
      for (let fret = 1; fret <= 9; fret++) {
        const q = cagedQuestion(shape, fret, makeRng(fret));
        expect(q.answer).toBe(shape);
        const target = (rootPc[shape] + fret) % 12;
        const fits = q.options.filter((o) => (rootPc[o.value as keyof typeof rootPc] + fret) % 12 === target);
        expect(fits).toHaveLength(1);
      }
    }
  });
});

describe('nível 5: ouvido', () => {
  it('as 4 tétrades, cada uma com o seu som', () => {
    const qs = buildQuiz('n5-ouvido', 10, makeRng(1));
    for (const q of qs) {
      expect(q.prompt).toBe('Que tipo de acorde é este?');
      expect(labels(q)).toEqual(['Sétima maior (7M)', 'Com sétima (7)', 'Menor com sétima (m7)', 'Meio-diminuto (m7♭5)']);
      const root = midisOf(q.audio)[0]!;
      const shape = (id: string) => midisOf(q.optionAudio![id]).map((m) => m - root);
      expect(shape('7m')).toEqual([0, 4, 7, 11]);
      expect(shape('7')).toEqual([0, 4, 7, 10]);
      expect(shape('m7')).toEqual([0, 3, 7, 10]);
      expect(shape('m7b5')).toEqual([0, 3, 6, 10]);
    }
  });
});

describe('nível 6: teoria', () => {
  it('nota que muda da menor natural para a harmônica', () => {
    const q = harmonicChangeQuestion(n('A'), rng);
    expect(q.prompt).toBe('Da menor natural para a menor harmônica de Lá, qual nota muda?');
    expect(answerLabel(q)).toBe('Sol (G)');
    expect(q.explanation).toContain('Sol vira Sol♯');
    expect(answerLabel(harmonicChangeQuestion(n('C'), rng))).toBe('Si♭ (B♭)');
  });

  it('só a 7ª muda e o acidente não entrega a resposta', () => {
    for (const tonic of ['A', 'E', 'B', 'D', 'G', 'C', 'F']) {
      const natural = scaleNotes(n(tonic), 'menor');
      const harmonic = scaleNotes(n(tonic), 'menor-harmonica');
      const changed = natural.filter((x, i) => toPitchClass(x) !== toPitchClass(harmonic[i]!));
      expect(changed).toHaveLength(1);
      for (let seed = 1; seed <= 50; seed++) {
        const q = harmonicChangeQuestion(n(tonic), makeRng(seed));
        expect(q.answer).toBe(`${changed[0]!.letter}${changed[0]!.alt === 1 ? '#' : changed[0]!.alt === -1 ? 'b' : ''}`);
        const wrong = q.options.filter((o) => o.value !== q.answer).map((o) => n(o.value));
        expect(wrong.some((w) => (w.alt !== 0) === (changed[0]!.alt !== 0)), labels(q).join()).toBe(true);
      }
    }
  });

  it('frígio dominante de Mi vem de Lá menor harmônica', () => {
    const q = phrygianSourceQuestion(n('E'), rng);
    expect(q.prompt).toBe('De qual menor harmônica vem o frígio dominante de Mi?');
    expect(answerLabel(q)).toBe('Lá menor harmônica');
    expect(q.options).toHaveLength(4);
    expect(labels(q)).toContain('Mi menor harmônica');
  });

  it('a menor harmônica da resposta tem as mesmas notas do frígio dominante', () => {
    const sorted = (xs: SpelledNote[]) => xs.map(toPitchClass).sort((a, b) => a - b).join();
    for (const tonic of ['E', 'B', 'F#', 'A', 'D', 'G', 'C']) {
      for (let seed = 1; seed <= 30; seed++) {
        const q = phrygianSourceQuestion(n(tonic), makeRng(seed));
        const fits = q.options.filter((o) => sorted(scaleNotes(n(o.value), 'menor-harmonica')) === sorted(scaleNotes(n(tonic), 'frigio-dominante')));
        expect(fits.map((o) => o.value)).toEqual([q.answer]);
      }
    }
  });

  it('V da cadência andaluza é maior', () => {
    const q = andalusianQuestion(n('A'), rng);
    expect(q.prompt).toContain('Am – G – F');
    expect(answerLabel(q)).toBe('E');
    expect(labels(q)).toContain('Em');
    expect(answerLabel(andalusianQuestion(n('D'), rng))).toBe('A');
  });

  it('cadência andaluza: ao menos duas opções maiores e duas menores', () => {
    for (const tonic of ['A', 'E', 'B', 'D', 'G', 'C', 'F']) {
      const q = andalusianQuestion(n(tonic), makeRng(3));
      const majors = q.options.filter((o) => parseChordSymbol(o.value)!.quality === 'maior');
      expect(majors).toHaveLength(2);
      expect(new Set(q.options.map((o) => chordPcs(o.value).join())).size).toBe(4);
    }
  });

  it('grau que separa o frígio do frígio dominante: a 3ª', () => {
    const q = phrygianDiffQuestion(n('E'), 'grau', rng);
    expect(q.answer).toBe('3');
    expect(answerLabel(q)).toBe('3ª');
    expect(q.prompt).toContain('Mi');
    const note = phrygianDiffQuestion(n('E'), 'nota', rng);
    expect(answerLabel(note)).toBe('Sol♯ (G♯)');
    expect(labels(note)).toContain('Sol (G)');
  });

  it('frígio × frígio dominante: só a 3ª muda e só uma nota serve', () => {
    for (const tonic of ['C', 'D', 'E', 'F', 'G', 'A', 'B']) {
      const a = scaleNotes(n(tonic), 'frigio');
      const b = scaleNotes(n(tonic), 'frigio-dominante');
      expect(a.map((x, i) => (toPitchClass(x) === toPitchClass(b[i]!) ? 0 : i + 1)).filter(Boolean)).toEqual([3]);
      const dominantOnly = toPitchClass(b[2]!);
      for (let seed = 1; seed <= 30; seed++) {
        const q = phrygianDiffQuestion(n(tonic), 'nota', makeRng(seed));
        const inDominant = new Set(b.map(toPitchClass));
        const inPhrygian = new Set(a.map(toPitchClass));
        const fits = q.options.filter((o) => {
          const pc = toPitchClass(n(o.value));
          return inDominant.has(pc) && !inPhrygian.has(pc);
        });
        expect(fits).toHaveLength(1);
        expect(toPitchClass(n(fits[0]!.value))).toBe(dominantOnly);
        const answer = n(q.answer);
        expect(q.options.filter((o) => o.value !== q.answer).some((o) => (n(o.value).alt !== 0) === (answer.alt !== 0)), labels(q).join()).toBe(true);
      }
    }
  });
});

describe('nível 6: ouvido', () => {
  it('escalas sobem uma oitava inteira, com a mesma tônica em todas as opções', () => {
    const kinds = ['menor', 'menor-harmonica', 'frigio'] as const;
    const q = scaleEarQuestion('menor-harmonica', n('A'), kinds);
    expect(q.prompt).toBe('Que escala é esta?');
    expect(labels(q)).toEqual(['Menor natural', 'Menor harmônica', 'Frígio']);
    expect(answerLabel(q)).toBe('Menor harmônica');
    expect(q.audio!.mode).toBe('sequence');
    const root = midisOf(q.audio)[0]!;
    expect(midisOf(q.audio)).toEqual([0, 2, 3, 5, 7, 8, 11, 12].map((x) => root + x));
    expect(midisOf(q.optionAudio!['menor'])).toEqual([0, 2, 3, 5, 7, 8, 10, 12].map((x) => root + x));
    expect(midisOf(q.optionAudio!['frigio'])).toEqual([0, 1, 3, 5, 7, 8, 10, 12].map((x) => root + x));
    expect(q.explanation).toContain('Sol♯');
  });

  it('2m × 2M sobe duas notas', () => {
    const qs = buildQuiz('n6-ouvido', 10, makeRng(2)).filter((q) => q.id.startsWith('ear-i'));
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(labels(q)).toEqual(['Segunda menor', 'Segunda maior']);
      const [a, b] = midisOf(q.audio) as [number, number];
      expect(b - a).toBe(q.answer === 'segunda-menor' ? 1 : 2);
    }
  });
});

describe('nível 7: teoria', () => {
  it('nota característica', () => {
    const q = characteristicQuestion('dorico', n('D'), rng);
    expect(q.prompt).toBe('Qual é a nota característica do dórico de Ré?');
    expect(answerLabel(q)).toBe('Si (B)');
    expect(answerLabel(characteristicQuestion('mixolidio', n('G'), rng))).toBe('Fá (F)');
    expect(answerLabel(characteristicQuestion('lidio', n('F'), rng))).toBe('Si (B)');
    expect(answerLabel(characteristicQuestion('frigio', n('E'), rng))).toBe('Fá (F)');
  });

  it('nota característica: grau certo, uma só resposta e acidente sem pista', () => {
    for (const mode of ['dorico', 'mixolidio', 'lidio', 'frigio', 'locrio'] as const) {
      expect(MODE_TONICS[mode].length).toBeGreaterThanOrEqual(5);
      for (const tonic of MODE_TONICS[mode].map(tonalName)) {
        const q = characteristicQuestion(mode, n(tonic), makeRng(5));
        const scale = scaleNotes(n(tonic), mode);
        const degreeIndex = { dorico: 5, mixolidio: 6, lidio: 3, frigio: 1, locrio: 4 }[mode];
        expect(toPitchClass(n(q.answer))).toBe(toPitchClass(scale[degreeIndex]!));
        expect(q.options.every((o) => scale.some((s) => toPitchClass(s) === toPitchClass(n(o.value))))).toBe(true);
        const answer = n(q.answer);
        // só falta uma opção igual quando a escala inteira não tem outra nota assim (Lá dórico: só o Fá♯ tem acidente)
        const available = scale.some((x) => !samePcAs(x, answer) && (x.alt !== 0) === (answer.alt !== 0));
        const alike = q.options.filter((o) => o.value !== q.answer).some((o) => (n(o.value).alt !== 0) === (answer.alt !== 0));
        expect(alike, labels(q).join()).toBe(available);
      }
    }
  });

  it('escala maior de onde vem o modo', () => {
    const q = modeParentQuestion('dorico', n('D'), rng);
    expect(q.prompt).toBe('Ré dórico usa as notas de qual escala maior?');
    expect(answerLabel(q)).toBe('Dó maior');
    expect(labels(q)).toContain('Ré maior');
    expect(answerLabel(modeParentQuestion('mixolidio', n('G'), rng))).toBe('Dó maior');
    expect(answerLabel(modeParentQuestion('lidio', n('F'), rng))).toBe('Dó maior');
  });

  it('modo: só uma escala maior tem as mesmas notas', () => {
    const sorted = (xs: SpelledNote[]) => xs.map(toPitchClass).sort((a, b) => a - b).join();
    for (const mode of ['dorico', 'mixolidio', 'lidio', 'frigio', 'locrio'] as const) {
      for (const tonic of MODE_TONICS[mode].map(tonalName)) {
        for (let seed = 1; seed <= 20; seed++) {
          const q = modeParentQuestion(mode, n(tonic), makeRng(seed));
          const fits = q.options.filter((o) => sorted(scaleNotes(n(o.value), 'maior')) === sorted(scaleNotes(n(tonic), mode)));
          expect(fits.map((o) => o.value)).toEqual([q.answer]);
          const answer = n(q.answer);
          expect(q.options.filter((o) => o.value !== q.answer).some((o) => (n(o.value).alt !== 0) === (answer.alt !== 0)), labels(q).join()).toBe(true);
        }
      }
    }
  });

  it('dominante secundária: V7 de vi em Dó = E7', () => {
    const q = secondaryDominantQuestion(n('C'), 6, rng);
    expect(answerLabel(q)).toBe('E7');
    expect(q.prompt).toContain('vi');
    expect(answerLabel(secondaryDominantQuestion(n('C'), 2, rng))).toBe('A7');
    expect(answerLabel(secondaryDominantQuestion(n('C'), 4, rng))).toBe('C7');
    expect(answerLabel(secondaryDominantQuestion(n('C'), 5, rng))).toBe('D7');
    expect(answerLabel(secondaryDominantQuestion(n('G'), 3, rng))).toBe('F♯7');
  });

  it('dominante secundária: todas as opções são dominantes e o V7 do I fica de fora da resposta', () => {
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'F', 'Bb', 'Eb', 'Ab']) {
      for (const step of [2, 3, 4, 5, 6] as const) {
        for (let seed = 1; seed <= 20; seed++) {
          const q = secondaryDominantQuestion(n(tonic), step, makeRng(seed));
          expect(q.options.every((o) => parseChordSymbol(o.value)!.quality === '7')).toBe(true);
          expect(new Set(q.options.map((o) => chordPcs(o.value).join())).size).toBe(4);
          const targetRoot = scaleNotes(n(tonic), 'maior')[step - 1]!;
          const answer = parseChordSymbol(q.answer)!;
          expect((toPitchClass(answer.root) + 5) % 12).toBe(toPitchClass(targetRoot));
        }
      }
    }
  });

  it('acorde emprestado: ♭VI em Dó (A♭) vem de Dó menor', () => {
    const q = borrowedChordQuestion(n('C'), 'bVI', rng);
    expect(q.prompt).toBe('Em Dó maior, o ♭VI (A♭) é um acorde emprestado. De qual tom ele vem?');
    expect(answerLabel(q)).toBe('Dó menor');
    expect(labels(q)).toContain('Dó maior');
    expect(answerLabel(borrowedChordQuestion(n('C'), 'iv', rng))).toBe('Dó menor');
    expect(borrowedChordQuestion(n('C'), 'iv', rng).prompt).toContain('iv (Fm)');
    expect(borrowedChordQuestion(n('C'), 'bVII', rng).prompt).toContain('♭VII (B♭)');
  });

  it('acorde emprestado: nenhuma opção errada contém o acorde', () => {
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'F']) {
      for (const token of ['bVI', 'iv', 'bVII'] as const) {
        for (let seed = 1; seed <= 30; seed++) {
          const q = borrowedChordQuestion(n(tonic), token, makeRng(seed));
          expect(q.options).toHaveLength(4);
          const kinds = q.options.map((o) => o.value.split('-')[1]);
          expect(kinds.filter((k) => k === 'menor').length).toBeGreaterThanOrEqual(2);
          expect(kinds.filter((k) => k === 'maior').length).toBeGreaterThanOrEqual(1);
          expect(q.answer).toBe(`${tonic}-menor`);
        }
      }
    }
  });
});

describe('nível 7: ouvido', () => {
  it('maior, mixolídio e dórico sobem uma oitava com a mesma tônica', () => {
    const kinds = ['maior', 'mixolidio', 'dorico'] as const;
    const q = scaleEarQuestion('mixolidio', n('G'), kinds);
    expect(labels(q)).toEqual(['Maior', 'Mixolídio', 'Dórico']);
    const root = midisOf(q.audio)[0]!;
    expect(midisOf(q.audio)).toEqual([0, 2, 4, 5, 7, 9, 10, 12].map((x) => root + x));
    expect(midisOf(q.optionAudio!['maior'])).toEqual([0, 2, 4, 5, 7, 9, 11, 12].map((x) => root + x));
    expect(midisOf(q.optionAudio!['dorico'])).toEqual([0, 2, 3, 5, 7, 9, 10, 12].map((x) => root + x));
  });

  it('modulação: IV–V–I num tom e de novo no tom acima', () => {
    const q = modulationQuestion(n('C'), 2);
    expect(labels(q)).toEqual(['Meio tom', '1 tom']);
    expect(answerLabel(q)).toBe('1 tom');
    expect(q.audio).toMatchObject({ mode: 'chords', gapMs: 1200 });
    const [f, g, c, g2, a, d] = ['F', 'G', 'C', 'G', 'A', 'D'].map(chordPcs);
    expect(chordsOf(q.audio).map(pcs)).toEqual([f, g, c, g2, a, d]);
    const half = modulationQuestion(n('D'), 1);
    expect(answerLabel(half)).toBe('Meio tom');
    expect(chordsOf(half.audio).map(pcs)).toEqual(['G', 'A', 'D', 'A♭', 'B♭', 'E♭'].map(chordPcs));
    expect(chordsOf(half.optionAudio!['um']).map(pcs)).toEqual(['G', 'A', 'D', 'A', 'B', 'E'].map(chordPcs));
    expect(half.explanation).toContain('Mi♭ maior');
  });

  it('modulação: os acordes ficam no registro e as tonalidades têm até 4 acidentes', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const q of buildQuiz('n7-ouvido', 10, makeRng(seed)).filter((x) => x.audio!.mode === 'chords')) {
        for (const c of chordsOf(q.audio)) {
          expect(c[0]).toBe(Math.min(...c));
          expect(c[0]).toBeGreaterThanOrEqual(40);
          expect(c[0]).toBeLessThanOrEqual(52);
        }
      }
    }
  });
});
