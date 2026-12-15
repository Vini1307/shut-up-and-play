import { freqToNote, type A4, type PitchClass } from '../theory';
import { shuffle } from './rng';

export type NoteSet = 'naturais' | 'todas';

const NOTES: Record<NoteSet, readonly PitchClass[]> = {
  naturais: [0, 2, 4, 5, 7, 9, 11],
  todas: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/** Notas de uma rodada: o conjunto inteiro embaralhado antes de repetir, nunca duas iguais seguidas. */
export function buildDeck(set: NoteSet, count: number, rng: () => number): PitchClass[] {
  const deck: PitchClass[] = [];
  while (deck.length < count) {
    const batch = shuffle(rng, NOTES[set]);
    // na emenda, a primeira repetiria a última: vai para o fim do lote
    if (batch[0] === deck.at(-1)) batch.push(batch.shift()!);
    deck.push(...batch);
  }
  return deck.slice(0, count);
}

/** Quanto a nota precisa soar seguida para valer. */
export const MATCH_HOLD_MS = 150;
/** Acerto com desvio maior que este sugere guitarra desafinada. */
export const FAR_CENTS = 30;

export type Heard = { pc: PitchClass; cents: number };

/**
 * Compara as leituras do microfone com a nota pedida, em qualquer oitava. Precisa da leitura crua
 * do suavizador (`onReading`): com o `freq` segurado na tela, um estalo pareceria nota sustentada.
 */
export function createNoteMatcher(a4: A4): {
  setTarget(pc: PitchClass): void;
  push(freq: number | null, now: number): { matched: boolean; heard: Heard | null };
} {
  let target: PitchClass | null = null;
  /** Nota soando agora e desde quando. */
  let current: PitchClass | null = null;
  let since = 0;
  /** Nota que acertou o alvo e segue soando sem interrupção. */
  let ringing: PitchClass | null = null;
  /** `ringing` no momento da troca de alvo: não é informada como nota ouvida. */
  let leftover: PitchClass | null = null;

  return {
    setTarget(pc) {
      target = pc;
      current = null;
      leftover = ringing;
    },
    push(freq, now) {
      if (freq === null) {
        current = ringing = leftover = null;
        return { matched: false, heard: null };
      }
      const { midi, cents } = freqToNote(freq, a4);
      const pc = (((midi % 12) + 12) % 12) as PitchClass;
      if (pc !== current) {
        current = pc;
        since = now;
      }
      if (pc !== ringing) ringing = leftover = null;
      if (now - since < MATCH_HOLD_MS) return { matched: false, heard: null };
      const matched = pc === target;
      if (matched) ringing = pc;
      return { matched, heard: pc === leftover ? null : { pc, cents } };
    },
  };
}
