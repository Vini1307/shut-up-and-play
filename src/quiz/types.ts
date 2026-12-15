export interface QuizOption {
  value: string;
  label: string;
}

export interface QuizAudio {
  midis: number[];
  mode: 'sequence' | 'together';
}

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
