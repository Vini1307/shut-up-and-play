export interface QuizOption {
  value: string;
  label: string;
}

/** Notas soltas (uma a uma ou juntas) ou uma sequência de acordes, um a cada `gapMs`. */
export type QuizAudio =
  | { midis: number[]; mode: 'sequence' | 'together' }
  | { chords: number[][]; mode: 'chords'; gapMs: number };

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
  answer: string;
  audio?: QuizAudio;
  /** Som de cada opção, com a mesma nota de partida (para comparar de ouvido). */
  optionAudio?: Record<string, QuizAudio>;
  tab?: { string: 1 | 2 | 3 | 4 | 5 | 6; fret: number };
  timeLimitMs?: number;
  /** Frase curta mostrada depois da resposta. */
  explanation: string;
}
