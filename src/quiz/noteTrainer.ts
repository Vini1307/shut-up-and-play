import { freqToNote, type A4, type PitchClass } from '../theory';
import { shuffle } from './rng';

export type NoteSet = 'naturais' | 'todas';

const NOTES: Record<NoteSet, readonly PitchClass[]> = {
  naturais: [0, 2, 4, 5, 7, 9, 11],
  todas: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

/**
 * Notas de uma rodada: o conjunto inteiro embaralhado antes de repetir, e nenhuma nota volta a menos
 * de 3 posições. Se voltasse (Lá, pulada, Lá), a corda do acerto anterior ainda poderia estar soando.
 */
export function buildDeck(set: NoteSet, count: number, rng: () => number): PitchClass[] {
  const deck: PitchClass[] = [];
  while (deck.length < count) {
    const batch = shuffle(rng, NOTES[set]);
    // na emenda, quem repetiria uma das duas últimas vai para o fim do lote
    const last = deck.at(-1);
    const tooClose = () =>
      batch[0] === last || batch[0] === deck.at(-2) ? 0 : batch[1] === last ? 1 : -1;
    for (let i = deck.length ? tooClose() : -1; i >= 0; i = tooClose()) {
      batch.push(...batch.splice(i, 1));
    }
    deck.push(...batch);
  }
  return deck.slice(0, count);
}

/** Quanto a nota precisa soar seguida para valer. */
export const MATCH_HOLD_MS = 150;
/** Intervalo entre leituras acima do qual não dá para dizer que a nota soou sem parar (quadro travado). */
export const MAX_GAP_MS = 100;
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
  let lastAt = -Infinity;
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
      const stalled = now - lastAt > MAX_GAP_MS;
      lastAt = now;
      if (freq === null) {
        current = ringing = leftover = null;
        return { matched: false, heard: null };
      }
      const { midi, cents } = freqToNote(freq, a4);
      const pc = (((midi % 12) + 12) % 12) as PitchClass;
      if (pc !== current || stalled) {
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
