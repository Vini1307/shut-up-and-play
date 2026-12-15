import { useStore } from '@nanostores/react';
import { isQuizPassed } from '../../lib/trailProgress';
import { buildQuiz } from '../../quiz/generators';
import { $progress, saveQuizRound } from '../../stores/progress';
import { QuizRunner } from '../quiz/QuizRunner';
import styles from './Quiz.module.css';

export { AUDIO_FAILED_MESSAGE } from '../quiz/QuizRunner';

export interface QuizProps {
  criterionId: string;
  /** Nota mínima (0..1) de uma rodada que conta. */
  minScore: number;
  /** Rodadas seguidas com nota mínima para cumprir. */
  rounds: number;
  /** Perguntas por rodada. */
  questions: number;
}

/** Quizzes de Ouvido (`n0-ouvido`, …) tocam notas: só eles baixam as amostras de antemão. */
const isEarQuiz = (id: string) => id.endsWith('-ouvido');

/** Rodadas seguidas no fim do histórico com nota >= minScore. */
function trailingStreak(scores: readonly number[], minScore: number): number {
  let n = 0;
  for (let i = scores.length - 1; i >= 0 && scores[i]! >= minScore; i--) n++;
  return n;
}

/** Quiz de um critério da trilha: a rodada é do `QuizRunner`; aqui ficam a nota gravada e a situação. */
export function Quiz({ criterionId, minScore, rounds, questions }: QuizProps) {
  const progress = useStore($progress);
  const scores = progress.quizzes[criterionId] ?? [];
  const passed = isQuizPassed(scores, minScore, rounds);

  return (
    <QuizRunner
      build={(rng) => buildQuiz(criterionId, questions, rng)}
      onFinish={(r) => saveQuizRound(criterionId, r.correct / r.total)}
      preloadAudio={isEarQuiz(criterionId)}
      status={
        passed ? (
          <p className={styles.badge}>Cumprido ✓</p>
        ) : (
          <p className={styles.rounds}>
            Rodadas seguidas com ≥ {Math.round(minScore * 100)}%:{' '}
            {Math.min(trailingStreak(scores, minScore), rounds)} de {rounds}
          </p>
        )
      }
    />
  );
}
