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
    [
      'nível: troca de corda difícil',
      '(0.6 2.5) 0.6{pm} 0.6{pm} 2.5 (3.6 5.5) (3.6 5.5) 1.5 0.5',
      { scale: 'blues' },
    ],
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
  }, 60_000);

  it('a nota que dá nome à escala aparece sempre que cabe na janela', () => {
    const color = { 'pentatonica-menor': [0], blues: [6], menor: [2, 8], frigio: [1], 'frigio-dominante': [4] };
    const missing = new Set<string>();
    for (const o of RIFF_TUNINGS.flatMap(combos)) {
      for (let seed = 1; seed <= 5; seed++) {
        const tonic = toPitchClass(o.tonic);
        const degrees = generateRiff({ ...o, seed }).notes.map((n) => (pcOf(n) - tonic + 12) % 12);
        if (!degrees.some((d) => color[o.scale].includes(d))) {
          missing.add(`${o.scale} ${o.level} ${o.tuning} ${noteSymbol(o.tonic)}`);
        }
      }
    }
    // frígio dominante: só no fácil, de janela menor, a 3ª maior pode não caber; ali fica a ♭2
    const dominant = [...missing].filter((m) => m.startsWith('frigio-dominante'));
    expect(dominant.filter((m) => !m.startsWith('frigio-dominante facil'))).toEqual([]);
    expect([...missing].sort()).toMatchInlineSnapshot(`
      [
        "blues dificil drop-a A",
        "blues dificil drop-a B♭",
        "blues dificil drop-b B",
        "blues dificil drop-b C",
        "blues dificil drop-c C",
        "blues dificil drop-c C♯",
        "blues dificil drop-c-sustenido C♯",
        "blues dificil drop-c-sustenido D",
        "blues dificil drop-d D",
        "blues dificil drop-d E♭",
        "blues dificil open-d D",
        "blues dificil open-d E♭",
        "blues dificil open-e E",
        "blues dificil open-e F",
        "blues dificil open-g A♭",
        "blues dificil open-g G",
        "blues facil drop-a A",
        "blues facil drop-a B♭",
        "blues facil drop-b B",
        "blues facil drop-b C",
        "blues facil drop-c C",
        "blues facil drop-c C♯",
        "blues facil drop-c-sustenido C♯",
        "blues facil drop-c-sustenido D",
        "blues facil drop-d D",
        "blues facil drop-d E♭",
        "blues facil open-d D",
        "blues facil open-d E♭",
        "blues facil open-e E",
        "blues facil open-e F",
        "blues facil open-g A♭",
        "blues facil open-g G",
        "blues medio drop-a A",
        "blues medio drop-a B♭",
        "blues medio drop-b B",
        "blues medio drop-b C",
        "blues medio drop-c C",
        "blues medio drop-c C♯",
        "blues medio drop-c-sustenido C♯",
        "blues medio drop-c-sustenido D",
        "blues medio drop-d D",
        "blues medio drop-d E♭",
        "blues medio open-d D",
        "blues medio open-d E♭",
        "blues medio open-e E",
        "blues medio open-e F",
        "blues medio open-g A♭",
        "blues medio open-g G",
        "frigio-dominante facil 7-cordas-la B♭",
        "frigio-dominante facil 7-cordas-la E♭",
        "frigio-dominante facil 7-cordas-padrao C",
        "frigio-dominante facil 7-cordas-padrao F",
        "frigio-dominante facil d-padrao A♭",
        "frigio-dominante facil d-padrao E♭",
        "frigio-dominante facil do-padrao C♯",
        "frigio-dominante facil do-padrao F♯",
        "frigio-dominante facil drop-a B",
        "frigio-dominante facil drop-a B♭",
        "frigio-dominante facil drop-a C",
        "frigio-dominante facil drop-a F",
        "frigio-dominante facil drop-b C",
        "frigio-dominante facil drop-b C♯",
        "frigio-dominante facil drop-b D",
        "frigio-dominante facil drop-b G",
        "frigio-dominante facil drop-c A♭",
        "frigio-dominante facil drop-c C♯",
        "frigio-dominante facil drop-c D",
        "frigio-dominante facil drop-c E♭",
        "frigio-dominante facil drop-c-sustenido A",
        "frigio-dominante facil drop-c-sustenido D",
        "frigio-dominante facil drop-c-sustenido E",
        "frigio-dominante facil drop-c-sustenido E♭",
        "frigio-dominante facil drop-d B♭",
        "frigio-dominante facil drop-d E",
        "frigio-dominante facil drop-d E♭",
        "frigio-dominante facil drop-d F",
        "frigio-dominante facil meio-tom-abaixo A",
        "frigio-dominante facil meio-tom-abaixo E",
        "frigio-dominante facil open-d B♭",
        "frigio-dominante facil open-d E",
        "frigio-dominante facil open-d E♭",
        "frigio-dominante facil open-d F",
        "frigio-dominante facil open-e C",
        "frigio-dominante facil open-e F",
        "frigio-dominante facil open-e F♯",
        "frigio-dominante facil open-e G",
        "frigio-dominante facil open-g A",
        "frigio-dominante facil open-g A♭",
        "frigio-dominante facil open-g B♭",
        "frigio-dominante facil open-g E♭",
        "frigio-dominante facil padrao B♭",
        "frigio-dominante facil padrao F",
        "frigio-dominante facil si-padrao C",
        "frigio-dominante facil si-padrao F",
      ]
    `);
  }, 60_000);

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
      dominante: src({ scale: 'frigio-dominante' }),
      dificil: src({ level: 'dificil', scale: 'frigio', tuning: 'drop-c', tonic: parseNote('C')!, seed: 3 }),
    }).toMatchInlineSnapshot(`
      {
        "dificil": "(0.6 0.5) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 1.5 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 3.5 0.4 | (0.6 0.5) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 1.5 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} (3.5 5.4) 0.6{pm} 0.6{pm} 0.6{pm} 1.6",
        "dominante": "(0.6 2.5) 0.6{pm} 1.6 0.6{pm} (0.6 2.5) 0.6{pm} 0.6{pm} 1.6 | (0.6 2.5) 0.6{pm} 1.6 0.6{pm} (1.6 3.5) (1.6 3.5) 4.6 0.5",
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

  it.each([NaN, Infinity, -5, 0, 1.5, 1_000_000])('semente inválida (%s) dá uma válida', (seed) => {
    const next = nextSeed({ ...base, seed });
    expect(Number.isInteger(next) && next >= 1 && next <= 999_999).toBe(true);
  });
});
