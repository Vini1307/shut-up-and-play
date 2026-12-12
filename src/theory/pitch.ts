export const A4_OPTIONS = [432, 440, 442, 444] as const;
export type A4 = (typeof A4_OPTIONS)[number];
export const IN_TUNE_CENTS = 5;

const round1 = (x: number): number => Math.round(x * 10) / 10;

/** Frequência em Hz de uma nota MIDI (69 = Lá 4 = a4). */
export function midiToFreq(midi: number, a4: A4 = 440): number {
  return a4 * 2 ** ((midi - 69) / 12);
}

/** Nota MIDI mais próxima e desvio em cents, em [-50, 50), arredondado a 0,1. */
export function freqToNote(freq: number, a4: A4 = 440): { midi: number; cents: number } {
  const exact = 69 + 12 * Math.log2(freq / a4);
  let midi = Math.round(exact);
  let cents = round1((exact - midi) * 100);
  if (cents >= 50) {
    midi += 1;
    cents = round1(cents - 100);
  }
  return { midi, cents: cents === 0 ? 0 : cents };
}

/** Corda mais próxima em cents. stringNumber 1 = a mais aguda; cents relativo à corda alvo. */
export function nearestString(
  freq: number,
  strings: readonly number[],
  a4: A4 = 440,
): { index: number; stringNumber: number; midi: number; cents: number } {
  let best = 0;
  let bestCents = Infinity;
  strings.forEach((midi, i) => {
    const c = 1200 * Math.log2(freq / midiToFreq(midi, a4));
    if (Math.abs(c) < Math.abs(bestCents)) {
      best = i;
      bestCents = c;
    }
  });
  return { index: best, stringNumber: strings.length - best, midi: strings[best]!, cents: bestCents };
}

export type TuneStatus = 'afinado' | 'baixo' | 'alto';

export function tuneStatus(cents: number): TuneStatus {
  if (Math.abs(cents) <= IN_TUNE_CENTS) return 'afinado';
  return cents < 0 ? 'baixo' : 'alto';
}
