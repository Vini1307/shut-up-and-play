import { describe, expect, it } from 'vitest';
import { QUIZ_IDS, buildQuiz } from '../../../src/quiz/generators';
import {
  LEVEL_567_MAKERS,
  MODE_TONICS,
  CHARACTERISTIC_TONICS,
  SECONDARY_COMBOS,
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

describe('níveis 5 a 7: propriedades em 200 sementes', { timeout: 20_000 }, () => {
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
          // sem tonalidades de mais de 4 acidentes (Si, Fá♯, Ré♭, Dó♯, Sol♭ maior)
          expect(q.prompt + q.explanation, where).not.toMatch(/Si maior|Fá♯ maior|Ré♭ maior|Dó♯ maior|Sol♭ maior/);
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
});

describe('nível 5: teoria', () => {
  it('notas da tétrade', () => {
    const q = tetradNotesQuestion(n('C'), '7m', rng);
    expect(q.prompt).toBe('Quais são as notas de C7M (Cmaj7)?');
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
    expect(q.prompt).toContain('o iii7?');
    expect(q.prompt).toContain('Ré maior');
    expect(answerLabel(tetradDegreeQuestion(n('C'), 1, rng))).toBe('C7M');
    expect(answerLabel(tetradDegreeQuestion(n('C'), 5, rng))).toBe('G7');
    expect(answerLabel(tetradDegreeQuestion(n('C'), 7, rng))).toBe('Bm7(♭5)');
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

  it('forma do CAGED: com a pestana na casa 3, Dó usa a forma de Lá', () => {
    const q = cagedQuestion('A', 3, rng);
    expect(q.prompt).toBe('Com a pestana na casa 3, qual forma do CAGED toca Dó (C)?');
    expect(answerLabel(q)).toBe('Forma de Lá (A)');
    expect(q.options).toHaveLength(4);
    expect(q.explanation).toBe(
      'A forma de Lá é o desenho do acorde de Lá aberto. Com a pestana na casa 3, tudo sobe 3 semitons: Lá vira Dó.',
    );
    expect(cagedQuestion('E', 1, rng).explanation).toContain('tudo sobe 1 semitom: Mi vira Fá');
  });

  it('forma do CAGED: tabela escrita à mão, nota de cada forma com a pestana em cada casa (1 a 9)', () => {
    // acorde maior aberto de cada forma + casa da pestana = nota do acorde
    const table: Record<string, string[]> = {
      C: ['C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A'],
      A: ['B♭', 'B', 'C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯'],
      G: ['A♭', 'A', 'B♭', 'B', 'C', 'C♯', 'D', 'E♭', 'E'],
      E: ['F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B', 'C', 'C♯'],
      D: ['E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'],
    };
    for (const shape of ['C', 'A', 'G', 'E', 'D'] as const) {
      for (let fret = 1; fret <= 9; fret++) {
        const q = cagedQuestion(shape, fret, makeRng(fret));
        const target = table[shape]![fret - 1]!;
        expect(q.prompt, `${shape} ${fret}`).toContain(`casa ${fret}, qual forma do CAGED toca`);
        expect(q.prompt).toMatch(new RegExp(`\\(${target}\\)\\?$`));
        // só uma das 4 formas oferecidas, com a pestana nessa casa, toca essa nota
        const fits = q.options.filter((o) => table[o.value]![fret - 1] === target);
        expect(fits.map((o) => o.value), `${shape} ${fret}`).toEqual([shape]);
        expect(q.answer).toBe(shape);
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

  it('modulação: o 2º trecho é o 1º, nota por nota, meio tom ou 1 tom acima, em todos os pares', () => {
    const tonics = ['C', 'D', 'Eb', 'E', 'F', 'G', 'Ab', 'A', 'Bb'];
    for (const t of tonics) {
      for (const semitones of [1, 2] as const) {
        const q = modulationQuestion(n(t), semitones);
        for (const audio of [q.audio, q.optionAudio!['meio'], q.optionAudio!['um']]) {
          const chords = chordsOf(audio);
          expect(chords).toHaveLength(6);
        }
        for (const [key, s] of [['meio', 1], ['um', 2]] as const) {
          const chords = chordsOf(q.optionAudio![key]);
          chords.slice(0, 3).forEach((c, i) => {
            expect(chords[i + 3]!, `${t} +${s}`).toEqual(c.map((m) => m + s));
          });
        }
        expect(chordsOf(q.audio)).toEqual(chordsOf(q.optionAudio![semitones === 1 ? 'meio' : 'um']));
      }
    }
  });

  it('modulação: os acordes ficam no registro', () => {
    for (let seed = 1; seed <= 100; seed++) {
      for (const q of buildQuiz('n7-ouvido', 10, makeRng(seed)).filter((x) => x.audio!.mode === 'chords')) {
        for (const c of chordsOf(q.audio)) {
          expect(c[0]).toBe(Math.min(...c));
          expect(c[0]).toBeGreaterThanOrEqual(40);
          expect(c[0]).toBeLessThanOrEqual(54);
        }
      }
    }
  });
});

describe('correções da revisão', { timeout: 20_000 }, () => {
  it('"em que grau?": um só id por rodada e a resposta muda de posição', () => {
    const positions = new Set<number>();
    for (let seed = 1; seed <= 100; seed++) {
      const qs = buildQuiz('n6-teoria', 10, makeRng(seed));
      expect(qs.filter((q) => q.prompt.endsWith('Em que grau?')).length).toBeLessThanOrEqual(1);
    }
    for (const t of ['C', 'D', 'E', 'F', 'G', 'A', 'B']) {
      for (let seed = 1; seed <= 30; seed++) {
        const q = phrygianDiffQuestion(n(t), 'grau', makeRng(seed));
        expect(q.id).toBe('n6t-frigio-grau');
        positions.add(q.options.findIndex((o) => o.value === q.answer));
      }
    }
    expect(positions.size).toBe(4);
  });

  it('lócrio: a explicação não diz que só o ♭5 separa da menor natural', () => {
    const q = characteristicQuestion('locrio', n('B'), rng);
    expect(q.explanation).toContain('nenhum outro modo da escala maior tem a 5ª diminuta');
    expect(q.explanation).not.toContain('menor natural');
    expect(q.explanation).toContain('(Fá)');
  });

  it('as dicas de ouvido separam as opções de cada quiz', () => {
    const hint = (type: Parameters<typeof scaleEarQuestion>[0], kinds: Parameters<typeof scaleEarQuestion>[2]) =>
      scaleEarQuestion(type, n('A'), kinds).explanation.split(': ')[1]!.split('. ').slice(1).join('. ');
    const minor = ['menor', 'menor-harmonica', 'frigio'] as const;
    const modes = ['maior', 'mixolidio', 'dorico'] as const;
    expect(new Set(minor.map((k) => hint(k, minor))).size).toBe(3);
    expect(new Set(modes.map((k) => hint(k, modes))).size).toBe(3);
    expect(hint('menor', minor)).toContain('A 2ª fica 1 tom acima da tônica');
    expect(hint('dorico', modes)).toBe('A 3ª é menor; na maior e no mixolídio, ela é maior.');
    expect(hint('frigio', minor)).not.toContain('7ª');
  });

  it('o acidente nunca entrega a resposta, nas combinações que o quiz sorteia', () => {
    const alike = (q: QuizQuestion) => {
      const a = n(q.answer.split(' ')[0]!.includes('7') ? q.answer.replace(/7.*/, '') : q.answer);
      return q.options.filter((o) => o.value !== q.answer).some((o) => (n(o.value.replace(/7.*/, '')).alt !== 0) === (a.alt !== 0));
    };
    let checked = 0;
    for (const mode of ['dorico', 'mixolidio', 'lidio', 'frigio', 'locrio'] as const) {
      for (const t of CHARACTERISTIC_TONICS[mode]) {
        expect(alike(characteristicQuestion(mode, t, makeRng(1))), `${mode} ${tonalName(t)}`).toBe(true);
        checked++;
      }
    }
    for (const t of SECONDARY_COMBOS) {
      expect(alike(secondaryDominantQuestion(t.tonic, t.step, makeRng(1))), `${tonalName(t.tonic)} ${t.step}`).toBe(true);
      checked++;
    }
    expect(checked).toBeGreaterThan(50);
    // Mi lócrio (só o Si♭ tem acidente) e V7 do IV em Si♭ maior (só o B♭7) ficam de fora
    expect(CHARACTERISTIC_TONICS.locrio.map(tonalName)).not.toContain('E');
    expect(SECONDARY_COMBOS.some((c) => tonalName(c.tonic) === 'Bb' && c.step === 4)).toBe(false);
  });

  it('as opções de nota e de acorde de todos os quizzes têm alturas diferentes', () => {
    for (const id of IDS) {
      for (let seed = 1; seed <= 100; seed++) {
        for (const q of buildQuiz(id, 10, makeRng(seed))) {
          const notes = q.options.map((o) => parseNote(o.value));
          const sounds = notes.every(Boolean) ? notes.map((x) => String(toPitchClass(x!))) : q.options.map((o) => (parseChordSymbol(o.value) ? chordPcs(o.value).join() : null));
          if (sounds.includes(null)) continue;
          expect(new Set(sounds).size, `${q.prompt} ${labels(q).join(' | ')}`).toBe(sounds.length);
        }
      }
    }
  });

  it('nomes iguais aos do resto do site', () => {
    expect(tetradNotesQuestion(n('C'), '7m', rng).prompt).toBe('Quais são as notas de C7M (Cmaj7)?');
    expect(tetradNotesQuestion(n('C'), '7', rng).prompt).toBe('Quais são as notas de C7?');
    expect(tetradDegreeQuestion(n('C'), 7, rng).prompt).toBe('No campo harmônico de Dó maior em tétrades, qual acorde é o viiø7?');
    expect(tetradDegreeQuestion(n('D'), 3, rng).prompt).toContain('o iii7?');
  });

  it('acorde emprestado: liga o ♭VI do maior ao VI do menor', () => {
    expect(borrowedChordQuestion(n('C'), 'bVI', rng).explanation).toBe(
      'Dó menor tem Mi♭, Lá♭ e Si♭, que Dó maior não tem. Em Dó menor, o A♭ é o VI; visto de Dó maior, vira ♭VI.',
    );
    expect(borrowedChordQuestion(n('C'), 'iv', rng).explanation).toContain('Em Dó menor, o Fm é o iv');
  });

  it('acorde emprestado: nenhuma opção errada tem as notas do acorde na escala, a certa tem', () => {
    const inScale = (symbol: string, key: string) => {
      const [tonic, mode] = key.split('-') as [string, 'maior' | 'menor'];
      const scale = new Set(scaleNotes(n(tonic), mode === 'maior' ? 'maior' : 'menor').map(toPitchClass));
      const c = parseChordSymbol(symbol)!;
      return chordNotes(c.root, c.quality).every((x) => scale.has(toPitchClass(x)));
    };
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'F']) {
      for (const token of ['bVI', 'iv', 'bVII'] as const) {
        const q = borrowedChordQuestion(n(tonic), token, makeRng(4));
        const symbol = /\(([^)]+)\)/.exec(q.prompt)![1]!;
        for (const o of q.options) expect(inScale(symbol, o.value), `${q.prompt} ${o.value}`).toBe(o.value === q.answer);
      }
    }
  });
});
