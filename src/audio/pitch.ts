import { PitchDetector } from 'pitchy';

export interface PitchReading {
  freq: number;
  clarity: number;
  rms: number;
}

export const MIN_RMS = 0.01;
export const MIN_CLARITY = 0.9;
const OCTAVE_MARGIN = 0.05;
export const FREQ_RANGE = { min: 50, max: 1200 } as const;

/** Autocorrelação normalizada (pela energia da região sobreposta) no atraso dado. */
function acf(buf: Float32Array, lag: number): number {
  const n = buf.length - lag;
  if (lag < 1 || n <= 0) return 0;
  let sum = 0;
  let e1 = 0;
  let e2 = 0;
  for (let i = 0; i < n; i++) {
    const a = buf[i]!;
    const b = buf[i + lag]!;
    sum += a * b;
    e1 += a * a;
    e2 += b * b;
  }
  const d = Math.sqrt(e1 * e2);
  return d > 0 ? sum / d : 0;
}

/** Melhor autocorrelação em torno do atraso (tolera atraso fracionário). */
function acfAround(buf: Float32Array, lag: number): number {
  const r = Math.round(lag);
  return Math.max(acf(buf, r - 1), acf(buf, r), acf(buf, r + 1));
}

export function createPitchDetector(
  bufferSize: number,
): (buf: Float32Array, sampleRate: number) => PitchReading | null {
  const detector = PitchDetector.forFloat32Array(bufferSize);
  return (buf, sampleRate) => {
    let sq = 0;
    for (let i = 0; i < buf.length; i++) sq += buf[i]! * buf[i]!;
    const rms = Math.sqrt(sq / buf.length);
    if (rms < MIN_RMS) return null;

    const [found, clarity] = detector.findPitch(buf, sampleRate);
    if (clarity < MIN_CLARITY) return null;
    let freq = found;

    // Correção de oitava: o pitchy às vezes devolve um harmônico em vez da fundamental.
    const half = freq / 2;
    if (half >= FREQ_RANGE.min) {
      const lag = sampleRate / freq;
      const at1 = acfAround(buf, lag);
      const at2 = acfAround(buf, lag * 2);
      // Só 0,9 × não basta: num sinal periódico, T e 2T correlacionam igual e tudo viraria oitava
      // abaixo. Exige também que 2T supere T de verdade (fundamental fraca => T "vazou" para 2f0).
      if (at2 >= 0.9 * at1 && at2 > at1 + OCTAVE_MARGIN) freq = half;
    }

    if (!(freq >= FREQ_RANGE.min && freq <= FREQ_RANGE.max)) return null;
    return { freq, clarity, rms };
  };
}

export function createSmoother(size = 5): {
  push(freq: number | null): number | null;
  reset(): void;
} {
  let history: number[] = [];
  let misses = 0;
  return {
    push(freq) {
      if (freq === null) {
        misses += 1;
        if (misses >= 3) {
          history = [];
          return null;
        }
      } else {
        misses = 0;
        history.push(freq);
        if (history.length > size) history.shift();
      }
      if (history.length === 0) return null;
      const sorted = [...history].sort((a, b) => a - b);
      return sorted[Math.floor(sorted.length / 2)]!;
    },
    reset() {
      history = [];
      misses = 0;
    },
  };
}
