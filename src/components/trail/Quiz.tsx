import { useStore } from '@nanostores/react';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { playNotes, preloadSamples, type PlayResult } from '../../audio/engine';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { isQuizPassed } from '../../lib/trailProgress';
import { buildQuiz } from '../../quiz/generators';
import { makeRng } from '../../quiz/rng';
import type { QuizQuestion } from '../../quiz/types';
import { $progress, saveQuizRound } from '../../stores/progress';
import styles from './Quiz.module.css';
import { TabSnippet } from './TabSnippet';

export interface QuizProps {
  criterionId: string;
  /** Nota mínima (0..1) de uma rodada que conta. */
  minScore: number;
  /** Rodadas seguidas com nota mínima para cumprir. */
  rounds: number;
  /** Perguntas por rodada. */
  questions: number;
}

export const AUDIO_FAILED_MESSAGE = 'Não deu para tocar o som. Tente de novo.';

type AudioState = 'loading' | 'ok' | 'failed';
/** Resposta de uma pergunta: o valor escolhido, ou `null` quando o tempo acabou. */
type Answer = string | null;

const TIMER_TICK_MS = 100;

/** Quizzes de Ouvido (`n0-ouvido`, …) tocam notas: só eles baixam as amostras de antemão. */
const isEarQuiz = (id: string) => id.endsWith('-ouvido');

/** Rodadas seguidas no fim do histórico com nota >= minScore. */
function trailingStreak(scores: readonly number[], minScore: number): number {
  let n = 0;
  for (let i = scores.length - 1; i >= 0 && scores[i]! >= minScore; i--) n++;
  return n;
}

export function Quiz({ criterionId, minScore, rounds, questions }: QuizProps) {
  const progress = useStore($progress);
  const [qs, setQs] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [audio, setAudio] = useState<AudioState>('ok');
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: number; total: number } | null>(null);
  /** Troca a cada pergunta: um som que termina de carregar depois não mexe na pergunta nova. */
  const tokenRef = useRef(0);
  const promptRef = useRef<HTMLParagraphElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  /** Última promessa devolvida por `playNotes`, para reconhecer um pedido agrupado com o anterior. */
  const lastPlayRef = useRef<Promise<PlayResult> | null>(null);
  /** Prazo (Date.now) da pergunta com tempo, fixado quando ela aparece. */
  const deadlineRef = useRef(0);
  const earQuiz = isEarQuiz(criterionId);

  useIdleAudioPreload();

  const q = qs?.[index];
  const answered = answers.length > index;
  const answer = answered ? answers[index] : undefined;

  // desmontar (sair da página) descarta qualquer som pendente; nada é gravado
  useEffect(
    () => () => {
      tokenRef.current++;
    },
    [],
  );

  function play(question: QuizQuestion) {
    const token = ++tokenRef.current;
    if (!question.audio) {
      setAudio('ok');
      return;
    }
    setAudio('loading');
    request(question.audio, token);
  }

  /**
   * Chamado direto do clique: o `start()` do áudio roda dentro do gesto. O motor agrupa um pedido
   * feito enquanto o anterior ainda carrega (devolve a MESMA promessa); nesse caso o que soou foi
   * a pergunta anterior, então pede de novo as notas desta antes de liberar as opções.
   */
  function request(audioSpec: NonNullable<QuizQuestion['audio']>, token: number) {
    const p = playNotes(audioSpec.midis, audioSpec.mode);
    const coalesced = p === lastPlayRef.current;
    lastPlayRef.current = p;
    void p.then((r) => {
      if (token !== tokenRef.current) return;
      if (coalesced) request(audioSpec, token);
      else setAudio(r.ok ? 'ok' : 'failed');
    });
  }

  function present(question: QuizQuestion) {
    setRemainingMs(question.timeLimitMs ?? null);
    // o prazo conta de quando a pergunta aparece: "Ouvir de novo" não reinicia o relógio
    deadlineRef.current = Date.now() + (question.timeLimitMs ?? 0);
    play(question);
  }

  function startRound() {
    const round = buildQuiz(criterionId, questions, makeRng(Date.now()));
    setQs(round);
    setIndex(0);
    setAnswers([]);
    setResult(null);
    present(round[0]!);
  }

  function choose(value: Answer) {
    if (!q || answered || audio !== 'ok') return;
    setAnswers((a) => (a.length === index ? [...a, value] : a));
  }

  function next() {
    if (!qs || !answered) return;
    if (index + 1 < qs.length) {
      setIndex(index + 1);
      present(qs[index + 1]!);
      return;
    }
    const correct = qs.filter((question, i) => answers[i] === question.answer).length;
    tokenRef.current++;
    saveQuizRound(criterionId, correct / qs.length);
    setResult({ correct, total: qs.length });
    setQs(null);
  }

  // contagem regressiva, só com a pergunta respondível; esgotou, conta como erro
  const timeLimitMs = q?.timeLimitMs;
  const timerRunning = timeLimitMs !== undefined && !answered && audio === 'ok';
  useEffect(() => {
    if (!timerRunning || timeLimitMs === undefined) return;
    const id = setInterval(() => {
      const left = Math.max(0, deadlineRef.current - Date.now());
      setRemainingMs(left);
      if (left === 0) {
        clearInterval(id);
        setAnswers((a) => (a.length === index ? [...a, null] : a));
      }
    }, TIMER_TICK_MS);
    return () => clearInterval(id);
  }, [timerRunning, timeLimitMs, index, qs]);

  // foco: a pergunta nova recebe o foco; respondida, o foco vai para "Próxima"; no fim, para a ação
  useEffect(() => {
    if (q && !answered) promptRef.current?.focus();
  }, [q, answered]);
  useEffect(() => {
    if (answered) nextRef.current?.focus();
  }, [answered, index]);
  useEffect(() => {
    if (result) startRef.current?.focus();
  }, [result]);

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey || !q) return;
    const target = e.target as HTMLElement;
    if (e.key === 'Enter') {
      // num botão, o Enter já é o clique dele
      if (target.closest('button, a')) return;
      if (answered) {
        e.preventDefault();
        next();
      }
      return;
    }
    const n = Number(e.key);
    if (Number.isInteger(n) && n >= 1 && n <= 4 && !answered) {
      const option = q.options[n - 1];
      if (option) {
        e.preventDefault();
        choose(option.value);
      }
    }
  }

  const scores = progress.quizzes[criterionId] ?? [];
  const passed = isQuizPassed(scores, minScore, rounds);
  const statusLine = passed ? (
    <p className={styles.badge}>Cumprido ✓</p>
  ) : (
    <p className={styles.rounds}>
      Rodadas seguidas com ≥ {Math.round(minScore * 100)}%:{' '}
      {Math.min(trailingStreak(scores, minScore), rounds)} de {rounds}
    </p>
  );

  // região viva sempre montada (primeiro filho nas duas telas, o React a preserva): só o texto muda,
  // então o leitor de tela anuncia a nota final. Vazia, fica fora do fluxo para não abrir espaço.
  const scoreRegion = (
    <div role="status" className={result ? undefined : 'visually-hidden'}>
      {result && (
        <p className={styles.score}>
          Você acertou {result.correct} de {result.total}
        </p>
      )}
    </div>
  );

  if (!qs || !q) {
    return (
      <div className={styles.quiz}>
        {scoreRegion}
        {statusLine}
        <button
          ref={startRef}
          type="button"
          className={styles.primary}
          onClick={startRound}
          onPointerDown={earQuiz ? () => void preloadSamples() : undefined}
          onFocus={earQuiz ? () => void preloadSamples() : undefined}
        >
          {result ? 'Nova rodada' : 'Começar rodada'}
        </button>
      </div>
    );
  }

  const correctLabel = q.options.find((o) => o.value === q.answer)?.label ?? q.answer;
  const optionsLocked = answered || audio !== 'ok';

  return (
    <div className={styles.quiz} onKeyDown={onKeyDown}>
      {scoreRegion}
      <p className={styles.counter}>
        Pergunta {index + 1} de {qs.length}
      </p>
      <p ref={promptRef} tabIndex={-1} className={styles.prompt}>
        {q.prompt}
      </p>
      {q.tab && <TabSnippet string={q.tab.string} fret={q.tab.fret} />}
      {q.audio && (
        <button
          type="button"
          className={styles.secondary}
          onClick={() => play(q)}
          disabled={audio === 'loading'}
        >
          <span aria-hidden="true">▶ </span>Ouvir de novo
        </button>
      )}
      {audio === 'failed' && (
        <p className={styles.warning} role="alert">
          {AUDIO_FAILED_MESSAGE}
        </p>
      )}
      {timeLimitMs !== undefined && !answered && (
        <p className={styles.timer} role="timer">
          Tempo: {Math.ceil((remainingMs ?? timeLimitMs) / 1000)} s
        </p>
      )}

      <ul className={styles.options}>
        {q.options.map((o, i) => {
          const isAnswer = answered && o.value === q.answer;
          const isWrongPick = answered && o.value === answer && answer !== q.answer;
          return (
            <li key={o.value}>
              <button
                type="button"
                className={styles.option}
                data-state={isAnswer ? 'answer' : isWrongPick ? 'wrong' : undefined}
                disabled={optionsLocked}
                onClick={() => choose(o.value)}
              >
                <span className={styles.key} aria-hidden="true">
                  {i + 1}
                </span>
                {o.label}
                {isAnswer && <span aria-hidden="true"> ✓</span>}
                {isWrongPick && <span aria-hidden="true"> ✗</span>}
              </button>
            </li>
          );
        })}
      </ul>

      <div role="status" className={styles.feedback}>
        {answered && (
          <>
            {answer === null && <p>Tempo esgotado.</p>}
            <p className={styles.verdict}>{answer === q.answer ? 'Certo!' : `Era ${correctLabel}`}</p>
            <p>{q.explanation}</p>
          </>
        )}
      </div>

      <div className={styles.actions}>
        {answered && (
          <button ref={nextRef} type="button" className={styles.primary} onClick={next}>
            {index + 1 < qs.length ? 'Próxima' : 'Ver resultado'}
          </button>
        )}
        <button type="button" className={styles.secondary} onClick={startRound}>
          Recomeçar
        </button>
      </div>
    </div>
  );
}
