import { noteSymbol, notePt, type Letter, type PitchClass, type SpelledNote } from '../theory/notes';
import { shuffle } from './rng';
import type { QuizOption } from './types';

/** Auxiliares das perguntas, divididos entre os geradores (sem import circular). */

export type Rng = () => number;

export const NATURALS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export const pcOf = (n: number): PitchClass => ((((n % 12) + 12) % 12) as PitchClass);
export const natural = (letter: Letter): SpelledNote => ({ letter, alt: 0 });
/** "Mi (E)" */
export const ptWithLetter = (n: SpelledNote) => `${notePt(n)} (${noteSymbol(n)})`;
export const semitonsWord = (n: number) => (n === 1 ? '1 semitom' : `${n} semitons`);
/** "Dó, Mi e Sol" */
export const joinE = (xs: string[]) =>
  xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} e ${xs[xs.length - 1]}`;

/** Resposta + 3 números vizinhos dentro de [min, max], os mais próximos primeiro. */
export function numberOptions(rng: Rng, answer: number, min: number, max: number): QuizOption[] {
  const others: number[] = [];
  for (let n = min; n <= max; n++) if (n !== answer) others.push(n);
  const near = shuffle(rng, others)
    .sort((a, b) => Math.abs(a - answer) - Math.abs(b - answer))
    .slice(0, 3);
  return shuffle(rng, [answer, ...near]).map((n) => ({ value: String(n), label: String(n) }));
}
