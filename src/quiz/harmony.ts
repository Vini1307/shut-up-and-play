import { chordSymbol, degreeToChord, toPitchClass, tonalName, type ChordQualityId, type SpelledNote } from '../theory';
import { chordMidis } from './ear';
import { pcOf, ptWithLetter } from './shared';
import type { QuizAudio, QuizOption } from './types';

/** Auxiliares de opções e de sequências de acordes, divididos entre os geradores de níveis. */

/** Um acorde por compasso nas sequências: 1,2 s cada. */
const CHORD_GAP_MS = 1200;

export const noteOption = (n: SpelledNote): QuizOption => ({ value: tonalName(n), label: ptWithLetter(n) });
export const symbolOption = (symbol: string): QuizOption => ({ value: symbol, label: symbol });

export interface Chord {
  root: SpelledNote;
  quality: ChordQualityId;
}

export const symbolOf = (c: Chord) => chordSymbol(c.root, c.quality);
export const chordIn = (token: string, tonic: SpelledNote): Chord => degreeToChord(token, tonic, 'maior')!;

/**
 * Alturas de um acorde da sequência: fundamental entre MIDI 41 e 52 e a 3ª uma oitava acima, como
 * num acorde aberto de violão (a 3ª logo acima de uma fundamental grave embola o som).
 */
function chordSound({ root, quality }: Chord): number[] {
  const low = 41 + pcOf(toPitchClass(root) - 41);
  const [bass, third, ...rest] = chordMidis(low, root, quality);
  return [bass!, ...rest, third! + 12];
}

export const sequenceOf = (chords: Chord[]): QuizAudio => ({
  chords: chords.map(chordSound),
  mode: 'chords',
  gapMs: CHORD_GAP_MS,
});
