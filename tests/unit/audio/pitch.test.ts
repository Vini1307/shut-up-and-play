import { describe, expect, it } from 'vitest';
import { createPitchDetector, createSmoother } from '../../../src/audio/pitch';
import { harmonic, sine, whiteNoise } from './signals';

const SR = 48000;
const N = 4096;
const detect = createPitchDetector(N);

describe('detector de altura', () => {
  it.each([
    [82.41, 0.5],
    [55, 0.5],
    [329.63, 1],
  ])('seno de %f Hz', (f, tol) => {
    expect(Math.abs(detect(sine(f, SR, N, 0.5), SR)!.freq - f)).toBeLessThan(tol);
  });

  it('harmônicos fortes não derrubam para a oitava errada', () => {
    expect(Math.abs(detect(harmonic(55, SR, N, [0.4, 1, 0.3]), SR)!.freq - 55)).toBeLessThan(0.5);
    expect(Math.abs(detect(harmonic(110, SR, N, [1, 0.6, 0.4]), SR)!.freq - 110)).toBeLessThan(0.5);
  });

  it('silêncio, ruído e fora da faixa devolvem null', () => {
    expect(detect(new Float32Array(N), SR)).toBeNull();
    expect(detect(whiteNoise(N, 0.3), SR)).toBeNull();
    expect(detect(sine(30, SR, N, 0.5), SR)).toBeNull();
  });
});

describe('suavizador', () => {
  it('mediana das últimas leituras', () => {
    const s = createSmoother(5);
    let last: number | null = null;
    for (const f of [100, 101, 300, 102, 100]) last = s.push(f);
    expect(last).toBe(101);
  });
  it('três null zeram o histórico', () => {
    const s = createSmoother(5);
    s.push(100);
    s.push(null);
    s.push(null);
    expect(s.push(null)).toBeNull();
    expect(s.push(200)).toBe(200);
  });
});
