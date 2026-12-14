export interface QuizOption {
  value: string;
  label: string;
}

export interface QuizQuestion {
  id: string;
  prompt: string;
  options: QuizOption[];
  answer: string;
  audio?: { midis: number[]; mode: 'sequence' | 'together' };
  tab?: { string: 1 | 2 | 3 | 4 | 5 | 6; fret: number };
  timeLimitMs?: number;
  /** Frase curta mostrada depois da resposta. */
  explanation: string;
}
