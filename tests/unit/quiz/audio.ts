import type { QuizAudio } from '../../../src/quiz/types';

/** Notas de um som de `playNotes`; falha se a pergunta toca uma sequência de acordes. */
export function midisOf(audio: QuizAudio | undefined): number[] {
  if (!audio || audio.mode === 'chords') throw new Error('esperava notas, não acordes');
  return audio.midis;
}

/** Acordes de um som de `playChords`; falha se a pergunta toca notas soltas. */
export function chordsOf(audio: QuizAudio | undefined): number[][] {
  if (audio?.mode !== 'chords') throw new Error('esperava acordes');
  return audio.chords;
}
