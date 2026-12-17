import { describe, expect, it } from 'vitest';
import {
  RIFF_TUNINGS,
  generateRiff,
  isRiffAvailable,
  nextSeed,
  type RiffOptions,
} from '../../../src/riff/generate';
import { TUNING_IDS, getTuning, noteSymbol, parseNote, toPitchClass } from '../../../src/theory';
import { violations } from './rules';
import { base, combos, label, pcOf } from './sweep';

describe('o conferidor das regras pega cada erro', () => {
  const ok = '(0.6 2.5) 0.6{pm} 0.6{pm} 3.6 0.6{pm} 0.6{pm} 3.6 0.5';
  const other = '(0.6 2.5) 0.6{pm} 0.6{pm} 3.6 0.6{pm} 0.6{pm} 0.5 2.5';
  const check = (src: string, o: Partial<RiffOptions> = {}, subdivision = 2) =>
    violations(src, subdivision, { ...base, bars: src.includes('|') ? 2 : 1, ...o });

  it('aceita riffs certos', () => {
    expect(check(ok)).toEqual([]);
    expect(check(`${ok} | ${other}`)).toEqual([]);
  });

  it.each<[string, string, Partial<RiffOptions>?]>([
    ['0 duração do compasso', ok.replace(' 3.6 0.5', ' 0.5')],
    ['0 número de compassos', ok, { bars: 2 }],
    ['1 tempo 1 sem o power chord da tônica', ok.replace('(0.6 2.5)', '(3.6 5.5)')],
    ['1 final não leva à tônica', ok.replace(/0\.5$/, '3.6')],
    ['1 final em pausa', ok.replace(/3\.6 0\.5$/, '0.5 r')],
    ['2 não é power chord', ok.replace(/3\.6 0\.6/, '(3.6 4.5) 0.6')],
    ['2 power chord fora da escala', ok.replace(/3\.6 0\.6/, '(2.6 4.5) 0.6')],
    ['3 nota fora da escala', ok.replace(/3\.6 0\.6/, '1.6 0.6')],
    ['3 fora das 3 cordas graves', ok.replace(/3\.6 0\.6/, '0.3 0.6')],
    ['3 fora da janela de 5 casas', ok.replace(/3\.6 0\.6/, '5.6 0.6')],
    ['3 corda solta sem tônica solta', '(3.6 5.5) 3.6{pm} 3.6{pm} 1.6 3.6{pm} 3.6{pm} 1.6 0.4', { tonic: parseNote('G')! }],
    ['4 salto maior que 4 casas', ok.replace(/3\.6 0\.6/, '5.6 0.6')],
    ['4 nota repetida mais de 3 vezes', '(0.6 2.5) 3.6 3.6 3.6 3.6 0.6{pm} 0.6{pm} 0.5'],
    ['5 pedal sem palm mute', ok.replace('0.6{pm}', '0.6')],
    ['5 palm mute fora do pedal', ok.replace('(0.6 2.5)', '(0.6 2.5){pm}')],
    ['6 começo não se repete', `${ok} | ${other.replace('3.6', '0.5')}`],
    ['6 final não muda', `${ok} | ${ok}`],
    ['nível: cordas demais', ok.replace(/3\.6 0\.6/, '2.4 0.6')],
    ['nível: pausa no fácil', ok.replace('3.6', 'r')],
    ['nível: notas demais no fácil', '(0.6 2.5) 2.6 3.6 0.5 2.5 3.5 2.6 0.5'],
    ['nível: troca de corda difícil', ok.replace('3.6 0.5', '4.6 1.5')],
    ['nível: médio sem pausa', ok, { level: 'medio' }],
    ['nível: pulo de corda', ok.replace(/3\.6 0\.6/, '2.4 0.6')],
  ])('%s', (rule, src, o) => {
    expect(check(src, o)).toContain(rule);
  });
});

describe('generateRiff', () => {
  it('oferece só as afinações com as duas cordas graves a uma 4ª ou 5ª justa', () => {
    const fits = TUNING_IDS.filter((id) => {
      const [a, b] = getTuning(id)!.strings as [number, number];
      return [5, 7].includes(b - a);
    });
    expect(RIFF_TUNINGS).toEqual(fits);
    expect(TUNING_IDS.filter((id) => !RIFF_TUNINGS.includes(id))).toEqual([]);
  });

  it('nenhuma combinação fica de fora', () => {
    const out = RIFF_TUNINGS.flatMap(combos).filter((o) => !isRiffAvailable(o));
    expect(out.map(label)).toEqual([]);
  });

  it('a nota que dá nome à escala aparece sempre que cabe na janela', () => {
    const color = { 'pentatonica-menor': [0], blues: [6], menor: [2, 8], frigio: [1], 'frigio-dominante': [1, 4] };
    const missing = new Set<string>();
    for (const o of RIFF_TUNINGS.flatMap(combos)) {
      for (let seed = 1; seed <= 5; seed++) {
        const tonic = toPitchClass(o.tonic);
        const degrees = generateRiff({ ...o, seed }).notes.map((n) => (pcOf(n) - tonic + 12) % 12);
        if (!degrees.some((d) => color[o.scale].includes(d))) {
          missing.add(`${o.scale} ${o.tuning} ${noteSymbol(o.tonic)}`);
        }
      }
    }
    expect([...missing].sort()).toMatchInlineSnapshot(`
      [
        "blues drop-a A",
        "blues drop-a B♭",
        "blues drop-b B",
        "blues drop-b C",
        "blues drop-c C",
        "blues drop-c C♯",
        "blues drop-c-sustenido C♯",
        "blues drop-c-sustenido D",
        "blues drop-d D",
        "blues drop-d E♭",
        "blues open-d D",
        "blues open-d E♭",
        "blues open-e E",
        "blues open-e F",
        "blues open-g A♭",
        "blues open-g G",
      ]
    `);
  });

  it('mesmas opções dão o mesmo riff; o andamento não muda as notas', () => {
    for (const o of combos('drop-d')) {
      expect(generateRiff({ ...o, seed: 7 })).toEqual(generateRiff({ ...o, seed: 7 }));
      expect(generateRiff({ ...o, seed: 7, bpm: 180 })).toEqual(generateRiff({ ...o, seed: 7 }));
    }
  });

  it('o riff de uma semente não muda entre versões (links compartilhados)', () => {
    const src = (o: Partial<RiffOptions>) => generateRiff({ ...base, ...o }).src;
    expect({
      facil: src({}),
      medio: src({ level: 'medio', scale: 'blues', tonic: parseNote('A')!, seed: 2 }),
      dificil: src({ level: 'dificil', scale: 'frigio', tuning: 'drop-c', tonic: parseNote('C')!, seed: 3 }),
    }).toMatchInlineSnapshot(`
      {
        "dificil": "(0.6 0.5) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 1.5 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 3.5 0.4 | (0.6 0.5) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 1.5 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 0.6{pm} 1.6",
        "facil": "(0.6 2.5) 0.6{pm} 3.6 0.6{pm} 0.6{pm} 0.6{pm} 3.6 0.5 | (0.6 2.5) 0.6{pm} 3.6 0.6{pm} (0.6 2.5) 0.6{pm} 2.5 0.5",
        "medio": "(0.5 2.4) r 3.6 0.5{pm} (3.6 5.5) 0.5{pm} 0.5{pm} 3.6 | (0.5 2.4) r 3.6 0.5{pm} (3.6 5.5) r 1.4 2.4",
      }
    `);
  });

  it('grafia do tom: D♯ frígio, não E♭ com F♭', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 50; seed++) {
      const r = generateRiff({ ...base, tonic: parseNote('Eb')!, scale: 'frigio', level: 'medio', seed });
      r.notes.forEach((n) => seen.add(n));
      expect(r.chords[0]).toBe('D♯5');
      expect(r.notes[0]).toBe('D♯');
    }
    expect([...seen].sort()).toEqual(['A♯', 'B', 'C♯', 'D♯', 'E', 'F♯', 'G♯']);
  });
});

describe('nextSeed', () => {
  it('o próximo riff é sempre diferente do atual', () => {
    for (const combo of RIFF_TUNINGS.flatMap(combos).filter((_, i) => i % 7 === 0)) {
      let o = combo;
      for (let k = 0; k < 8; k++) {
        const next = { ...o, seed: nextSeed(o) };
        expect(generateRiff(next).src, label(o)).not.toBe(generateRiff(o).src);
        o = next;
      }
    }
  }, 60_000);

  it('depois da última semente volta à primeira', () => {
    expect(nextSeed({ ...base, seed: 999_999 })).toBeLessThan(10);
  });
});
