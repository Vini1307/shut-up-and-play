export function sine(freq: number, sr: number, n: number, amp = 0.5): Float32Array {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * Math.sin((2 * Math.PI * freq * i) / sr);
  return out;
}

/** Soma de harmônicos: amps[k] é a amplitude do harmônico k+1. */
export function harmonic(freq: number, sr: number, n: number, amps: readonly number[]): Float32Array {
  const out = new Float32Array(n);
  const total = amps.reduce((s, a) => s + Math.abs(a), 0) || 1;
  for (let i = 0; i < n; i++) {
    let v = 0;
    amps.forEach((a, k) => {
      v += a * Math.sin((2 * Math.PI * freq * (k + 1) * i) / sr);
    });
    out[i] = (0.5 * v) / total;
  }
  return out;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function whiteNoise(n: number, amp: number, seed = 1): Float32Array {
  const rnd = mulberry32(seed);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = amp * (rnd() * 2 - 1);
  return out;
}
