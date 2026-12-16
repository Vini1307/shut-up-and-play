import { describe, expect, it } from 'vitest';
import { QUIZ_IDS, buildQuiz } from '../../../src/quiz/generators';
import {
  bluesChordQuestion,
  degreeChordQuestion,
  degreeNoteQuestion,
  intervalSizeQuestion,
  ivEntryQuestion,
  keySignatureQuestion,
  missingNoteQuestion,
  noteDegreeQuestion,
  progressionQuestion,
  relativeMinorQuestion,
} from '../../../src/quiz/levels34';
import { makeRng } from '../../../src/quiz/rng';
import type { QuizQuestion } from '../../../src/quiz/types';
import { chordNotes, parseChordSymbol, parseNote, scaleNotes, toPitchClass, type SpelledNote } from '../../../src/theory';
import { chordsOf, midisOf } from './audio';

const rng = makeRng(7);
const n = (s: string): SpelledNote => parseNote(s)!;
const answerLabel = (q: QuizQuestion) => q.options.find((o) => o.value === q.answer)!.label;
const labels = (q: QuizQuestion) => q.options.map((o) => o.label);

/** Classes de altura, em ordem, sem repetição. */
const pcs = (midis: number[]) => [...new Set(midis.map((m) => m % 12))].sort((a, b) => a - b);
const chordPcs = (symbol: string) => {
  const c = parseChordSymbol(symbol)!;
  return pcs(chordNotes(c.root, c.quality).map(toPitchClass));
};

/** Tipos de pergunta cujas opções são notas ou acordes. */
const SOUNDING = ['n3t-nota', 'n3t-blues', 'n4t-falta', 'n4t-acorde', 'n4t-relativa'];

/** Som de uma opção de nota ou de acorde, para comparar; `null` se não dá para ler. */
function soundOf(value: string): string | null {
  const note = parseNote(value);
  if (note) return String(toPitchClass(note));
  return parseChordSymbol(value) ? chordPcs(value).join() : null;
}

describe('níveis 3 e 4: propriedades em 200 sementes', () => {
  const ids = QUIZ_IDS.filter((id) => /^n[34]/.test(id));

  it('os quatro quizzes estão registrados', () => {
    expect(ids).toEqual(['n3-teoria', 'n3-ouvido', 'n4-teoria', 'n4-ouvido']);
  });

  for (const id of ids) {
    it(`${id}: sem opções com o mesmo som, acordes no registro`, () => {
      const kinds = new Set<string>();
      for (let seed = 1; seed <= 200; seed++) {
        for (const q of buildQuiz(id, 10, makeRng(seed))) {
          const kind = q.id.split('-').slice(0, 2).join('-');
          kinds.add(kind);
          if (SOUNDING.includes(kind)) {
            const sounds = q.options.map((o) => soundOf(o.value));
            expect(sounds).not.toContain(null);
            expect(new Set(sounds).size, `${q.prompt} ${labels(q).join(' | ')}`).toBe(sounds.length);
          }
          // a grafia das opções não usa 𝄪 nem 𝄫
          expect(labels(q).join()).not.toMatch(/𝄪|𝄫/u);
          if (q.optionAudio) expect(q.optionAudio[q.answer]).toEqual(q.audio);
          for (const a of [q.audio, ...Object.values(q.optionAudio ?? {})]) {
            if (!a) continue;
            const chords = a.mode === 'chords' ? a.chords : a.mode === 'together' ? [a.midis] : [];
            for (const c of chords) {
              expect(c[0]).toBe(Math.min(...c));
              expect(c[0]).toBeGreaterThanOrEqual(40);
              expect(c[0]).toBeLessThanOrEqual(52);
              expect(Math.max(...c)).toBeLessThanOrEqual(76);
            }
          }
        }
      }
      expect(kinds.size).toBe(id.endsWith('teoria') ? 4 : 2);
      const expected = SOUNDING.filter((k) => k.startsWith(id === 'n3-teoria' ? 'n3t' : id === 'n4-teoria' ? 'n4t' : '-'));
      expect([...kinds]).toEqual(expect.arrayContaining(expected));
    });
  }

  it('n4-teoria só pergunta armaduras até 3 acidentes', () => {
    const asked = new Set<string>();
    for (let seed = 1; seed <= 200; seed++) {
      for (const q of buildQuiz('n4-teoria', 10, makeRng(seed))) {
        if (q.prompt.startsWith('Quantos acidentes')) asked.add(answerLabel(q));
      }
    }
    expect([...asked].sort()).toEqual(
      ['1 bemol', '1 sustenido', '2 bemóis', '2 sustenidos', '3 bemóis', '3 sustenidos', 'Nenhum'].sort(),
    );
  });
});

describe('nível 3: teoria', () => {
  it('nota do grau', () => {
    const q = degreeNoteQuestion('E', '♭7', rng);
    expect(q.prompt).toBe('Qual é a ♭7 de Mi (E)?');
    expect(answerLabel(q)).toBe('Ré (D)');
    expect(q.options).toHaveLength(4);
    expect(answerLabel(degreeNoteQuestion('C', '♭3', rng))).toBe('Mi♭ (E♭)');
    expect(answerLabel(degreeNoteQuestion('B', '5', rng))).toBe('Fá♯ (F♯)');
    expect(answerLabel(degreeNoteQuestion('F', '4', rng))).toBe('Si♭ (B♭)');
  });

  it('grau da nota na pentatônica', () => {
    const q = noteDegreeQuestion('A', '♭3', rng);
    expect(q.prompt).toBe('Na pentatônica menor de Lá (A), que grau é o Dó (C)?');
    expect(q.answer).toBe('♭3');
    expect(q.options).toHaveLength(4);
    for (const l of labels(q)) expect(['1', '♭3', '4', '5', '♭7']).toContain(l);
  });

  it('acordes do blues', () => {
    const q = bluesChordQuestion('A', 'IV7', rng);
    expect(q.prompt).toBe('Qual é o IV7 de Lá?');
    expect(answerLabel(q)).toBe('D7');
    expect(q.options).toHaveLength(4);
    expect(labels(q)).toEqual(expect.arrayContaining(['A7', 'D7', 'E7']));
    expect(answerLabel(bluesChordQuestion('E', 'V7', rng))).toBe('B7');
    expect(answerLabel(bluesChordQuestion('F', 'IV7', rng))).toBe('B♭7');
  });

  it('a explicação liga a letra contada ao acorde com acidente', () => {
    expect(bluesChordQuestion('B', 'V7', rng).explanation).toBe(
      'Conte 5 letras a partir de B: B, C, D, E, F. A letra é F; para dar 7 semitons, vira F♯. O V7 de Si é F♯7.',
    );
    expect(bluesChordQuestion('F', 'IV7', rng).explanation).toBe(
      'Conte 4 letras a partir de F: F, G, A, B. A letra é B; para dar 5 semitons, vira B♭. O IV7 de Fá é B♭7.',
    );
    expect(bluesChordQuestion('A', 'IV7', rng).explanation).toBe(
      'Conte 4 letras a partir de A: A, B, C, D. O IV7 fica 5 semitons acima de Lá: D7.',
    );
  });

  it('tamanho do intervalo', () => {
    const q = intervalSizeQuestion('terca-menor', rng);
    expect(q.prompt).toBe('Quantos semitons tem a terça menor?');
    expect(q.answer).toBe('3');
    expect(intervalSizeQuestion('terca-maior', rng).answer).toBe('4');
    expect(intervalSizeQuestion('quarta-justa', rng).answer).toBe('5');
    expect(intervalSizeQuestion('quinta-justa', rng).answer).toBe('7');
    expect(intervalSizeQuestion('setima-menor', rng).answer).toBe('10');
  });
});

describe('nível 3: ouvido', () => {
  it('entrada do IV', () => {
    const q = ivEntryQuestion('A', 3);
    expect(q.prompt).toBe('São 5 compassos, um acorde em cada. Em qual compasso entra o IV?');
    expect(labels(q)).toEqual(['Compasso 2', 'Compasso 3', 'Compasso 4', 'Compasso 5']);
    expect(answerLabel(q)).toBe('Compasso 3');
    expect(q.audio).toMatchObject({ mode: 'chords', gapMs: 1200 });
    const [a7, d7] = [chordPcs('A7'), chordPcs('D7')];
    expect(chordsOf(q.audio).map(pcs)).toEqual([a7, a7, d7, d7, d7]);
  });

  it('a explicação concorda em número', () => {
    expect(ivEntryQuestion('A', 2).explanation).toBe('O compasso 1 é A7, o I. O D7, que é o IV, entra no compasso 2.');
    expect(ivEntryQuestion('A', 4).explanation).toBe(
      'Os compassos 1 a 3 são A7, o I. O D7, que é o IV, entra no compasso 4.',
    );
  });

  it('os intervalos sobem e trazem as 4 opções', () => {
    const qs = buildQuiz('n3-ouvido', 10, makeRng(1)).filter((q) => q.audio!.mode === 'sequence');
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(labels(q)).toEqual(['Terça menor', 'Terça maior', 'Quarta justa', 'Quinta justa']);
      const [a, b] = midisOf(q.audio) as [number, number];
      expect(b - a).toBe({ 'terca-menor': 3, 'terca-maior': 4, 'quarta-justa': 5, 'quinta-justa': 7 }[q.answer]);
      expect(Object.keys(q.optionAudio!)).toHaveLength(4);
    }
  });
});

describe('nível 4: teoria', () => {
  it('nota que falta', () => {
    const q = missingNoteQuestion(n('D'), 3, rng);
    expect(q.prompt).toBe('Que nota falta na escala maior de Ré? Ré, Mi, __, Sol, Lá, Si, Dó♯');
    expect(answerLabel(q)).toBe('Fá♯ (F♯)');
    // o erro clássico, a mesma letra sem o acidente, sempre aparece
    expect(labels(q)).toContain('Fá (F)');
    expect(answerLabel(missingNoteQuestion(n('F'), 4, rng))).toBe('Si♭ (B♭)');
  });

  it('nota que falta: o acidente não entrega a resposta', () => {
    const altered = (note: SpelledNote) => note.alt !== 0;
    // 12 mil perguntas: junta as falhas e confere uma vez só
    const problems: string[] = [];
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab']) {
      const scalePcs = new Set(scaleNotes(n(tonic), 'maior').map(toPitchClass));
      for (const step of [2, 3, 4, 5, 6, 7] as const) {
        // Mi em Si maior e Dó em Lá♭ maior não têm: só caberia Mi♯ ou Dó♭, grafias raras de Fá e Si
        const hasSameLetter = !((tonic === 'B' && step === 4) || (tonic === 'Ab' && step === 3));
        for (let seed = 1; seed <= 200; seed++) {
          const q = missingNoteQuestion(n(tonic), step, makeRng(seed));
          const answer = n(q.answer);
          const wrong = q.options.filter((o) => o.value !== q.answer).map((o) => n(o.value));
          const check = (ok: boolean, what: string) => {
            if (!ok) problems.push(`${what}: ${q.prompt} ${labels(q).join(' | ')}`);
          };
          check(wrong.length === 3, 'não são 4 opções');
          check(new Set([answer, ...wrong].map(toPitchClass)).size === 4, 'mesmo som');
          check(!wrong.some((w) => scalePcs.has(toPitchClass(w))), 'opção já na escala');
          check(wrong.some((w) => w.letter === answer.letter) === hasSameLetter, 'mesma letra');
          // Dó maior já tem as 7 notas naturais: fora da escala só há notas com acidente
          check(wrong.some((w) => altered(w) === altered(answer)) === (tonic !== 'C'), 'acidente entrega');
        }
      }
    }
    expect(problems.slice(0, 5)).toEqual([]);
  });

  it('acorde do grau', () => {
    const q = degreeChordQuestion(n('D'), 6, rng);
    expect(q.prompt).toBe('Qual acorde é o vi em Ré maior?');
    expect(answerLabel(q)).toBe('Bm');
    expect(q.options).toHaveLength(4);
    expect(labels(q)).toContain('B');
    const vii = degreeChordQuestion(n('C'), 7, rng);
    expect(answerLabel(vii)).toBe('Bdim');
    expect(labels(vii)).toContain('Bm');
    expect(vii.prompt).toBe('Qual acorde é o vii° em Dó maior?');
  });

  it('o tipo de acorde do grau não entrega a resposta: outra opção também é desse tipo', () => {
    const qualityOf = (symbol: string) => parseChordSymbol(symbol)!.quality;
    for (const tonic of ['C', 'G', 'D', 'A', 'E', 'B', 'F', 'Bb', 'Eb', 'Ab']) {
      for (const step of [1, 2, 3, 4, 5, 6, 7] as const) {
        for (let seed = 1; seed <= 50; seed++) {
          const q = degreeChordQuestion(n(tonic), step, makeRng(seed));
          const same = q.options.filter((o) => qualityOf(o.value) === qualityOf(q.answer));
          expect(same.length, `${q.prompt} ${labels(q).join(' | ')}`).toBeGreaterThanOrEqual(2);
          expect(new Set(q.options.map((o) => soundOf(o.value))).size).toBe(4);
          // só a resposta e a versão com a qualidade trocada dividem a fundamental
          expect(new Set(q.options.map((o) => toPitchClass(parseChordSymbol(o.value)!.root))).size).toBe(3);
        }
      }
    }
  });

  it('armadura', () => {
    const q = keySignatureQuestion(n('A'), rng);
    expect(q.prompt).toBe('Quantos acidentes tem o tom de Lá maior?');
    expect(answerLabel(q)).toBe('3 sustenidos');
    expect(labels(q)).toEqual(expect.arrayContaining(['2 sustenidos', '3 bemóis']));
    expect(q.explanation).toBe('Lá maior tem Dó♯, Fá♯ e Sol♯: 3 sustenidos.');
    expect(answerLabel(keySignatureQuestion(n('Eb'), rng))).toBe('3 bemóis');
    expect(answerLabel(keySignatureQuestion(n('F'), rng))).toBe('1 bemol');
    expect(answerLabel(keySignatureQuestion(n('C'), rng))).toBe('Nenhum');
  });

  it('relativa menor', () => {
    const q = relativeMinorQuestion(n('G'), rng);
    expect(q.prompt).toBe('Qual é a relativa menor de Sol maior?');
    expect(answerLabel(q)).toBe('Em');
    expect(labels(q).sort()).toEqual(['Am', 'Bm', 'Em', 'Gm']);
  });
});

describe('nível 4: ouvido', () => {
  it('progressões no mesmo tom, com o som das duas opções', () => {
    const pop = ['G', 'D', 'Em', 'C'].map(chordPcs);
    const classic = ['G', 'C', 'D', 'G'].map(chordPcs);
    const a = progressionQuestion(n('G'), 'I–V–vi–IV');
    expect(a.prompt).toBe('Que progressão é esta?');
    expect(labels(a)).toEqual(['I–V–vi–IV', 'I–IV–V–I']);
    expect(answerLabel(a)).toBe('I–V–vi–IV');
    expect(a.audio).toMatchObject({ mode: 'chords', gapMs: 1200 });
    expect(chordsOf(a.audio).map(pcs)).toEqual(pop);
    expect(chordsOf(a.optionAudio!['I–IV–V–I']).map(pcs)).toEqual(classic);
    const b = progressionQuestion(n('G'), 'I–IV–V–I');
    expect(answerLabel(b)).toBe('I–IV–V–I');
    expect(chordsOf(b.audio).map(pcs)).toEqual(classic);
  });

  it('tríades: as 4 opções, cada uma com o seu som', () => {
    const qs = buildQuiz('n4-ouvido', 10, makeRng(1)).filter((q) => q.audio!.mode === 'together');
    expect(qs.length).toBeGreaterThan(0);
    for (const q of qs) {
      expect(labels(q)).toEqual(['Maior', 'Menor', 'Diminuto', 'Aumentado']);
      const root = midisOf(q.audio)[0]!;
      const shape = (id: string) => midisOf(q.optionAudio![id]).map((m) => m - root);
      expect(shape('maior')).toEqual([0, 4, 7]);
      expect(shape('menor')).toEqual([0, 3, 7]);
      expect(shape('dim')).toEqual([0, 3, 6]);
      expect(shape('aum')).toEqual([0, 4, 8]);
    }
  });
});
