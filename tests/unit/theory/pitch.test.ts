import { describe, expect, it } from 'vitest';
import { freqToNote, midiToFreq, nearestString, tuneStatus } from '../../../src/theory/pitch';
import { getTuning } from '../../../src/theory/tunings';

describe('midiToFreq', () => {
  it('Lá 4 segue o A4 escolhido', () => {
    expect(midiToFreq(69)).toBe(440);
    expect(midiToFreq(69, 432)).toBe(432);
  });
  it('Mi grave da guitarra', () => {
    expect(midiToFreq(40)).toBeCloseTo(82.41, 2);
  });
});

describe('freqToNote', () => {
  it('nota exata', () => {
    expect(freqToNote(440)).toEqual({ midi: 69, cents: 0 });
    expect(freqToNote(432, 432)).toEqual({ midi: 69, cents: 0 });
  });
  it('desvio em cents', () => {
    const r = freqToNote(445);
    expect(r.midi).toBe(69);
    expect(r.cents).toBeCloseTo(19.6, 1);
  });
  it('cents ficam em [-50, 50)', () => {
    for (let f = 100; f < 400; f += 0.37) {
      const { cents } = freqToNote(f);
      expect(cents).toBeGreaterThanOrEqual(-50);
      expect(cents).toBeLessThan(50);
    }
  });
});

describe('nearestString', () => {
  it('escolhe a corda mais próxima e mede relativo a ela', () => {
    const r = nearestString(84, getTuning('padrao')!.strings);
    expect(r.stringNumber).toBe(6);
    expect(r.index).toBe(0);
    expect(r.cents).toBeCloseTo(33.15, 1);
  });
  it('7 cordas: a mais grave é a 7', () => {
    expect(nearestString(55, getTuning('7-cordas-la')!.strings).stringNumber).toBe(7);
  });
});

describe('tuneStatus', () => {
  it('limites', () => {
    expect(tuneStatus(-5)).toBe('afinado');
    expect(tuneStatus(5)).toBe('afinado');
    expect(tuneStatus(-5.1)).toBe('baixo');
    expect(tuneStatus(12)).toBe('alto');
  });
});
