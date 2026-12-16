import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { playChords, playNotes, preloadSamples, type PlayResult } from '../../audio/engine';
import { playExclusive } from '../../audio/exclusive';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { makeRng } from '../../quiz/rng';
import type { QuizAudio, QuizQuestion } from '../../quiz/types';
import { TabSnippet } from '../trail/TabSnippet';
import styles from './QuizRunner.module.css';

/** Resultado de uma rodada inteira. */
export interface RoundResult {
  correct: number;
  total: number;
  /** Perguntas erradas, na ordem; `answer` é `null` quando o tempo acabou. */
  wrong: { question: QuizQuestion; answer: string | null }[];
}

export interface QuizRunnerProps {
  /** Monta as perguntas de uma rodada. */
  build: (rng: () => number) => QuizQuestion[];
  onFinish?: (r: RoundResult) => void;
  /** Baixa as amostras quando a pessoa aponta ou foca "Começar rodada". */
  preloadAudio?: boolean;
  /** Linha acima do botão de começar, fora da rodada. */
  status?: ReactNode;
  /** O que vem depois do botão "Nova rodada", no fim. */
  renderResult?: (r: RoundResult) => ReactNode;
}

export const AUDIO_FAILED_MESSAGE = 'Não deu para tocar o som. Tente de novo.';

type AudioState = 'loading' | 'ok' | 'failed';
/** Resposta de uma pergunta: o valor escolhido, ou `null` quando o tempo acabou. */
type Answer = string | null;

const TIMER_TICK_MS = 100;

/** Teclas 1 a 9: só as 9 primeiras opções têm número. */
const MAX_KEYS = 9;

/**
 * Última promessa devolvida por `playNotes` ou `playChords` (a fila é uma só), para reconhecer um
 * pedido agrupado com o anterior. Fica no módulo, como a fila do motor: uma rodada nova pode
 * começar (o runner remontado) com o som da rodada descartada ainda carregando.
 */
let lastPlay: Promise<PlayResult> | null = null;

/** Rodada de perguntas: som, opções, correção, tempo, teclado e foco. Não grava nada sozinho. */
export function QuizRunner({ build, onFinish, preloadAudio = false, status, renderResult }: QuizRunnerProps) {
  const [qs, setQs] = useState<QuizQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [audio, setAudio] = useState<AudioState>('ok');
  const [remainingMs, setRemainingMs] = useState<number | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  /** Troca a cada pergunta: um som que termina de carregar depois não mexe na pergunta nova. */
  const tokenRef = useRef(0);
  /** Cala o último som pedido por este runner, tocando, agendado ou carregando. */
  const silenceRef = useRef<() => void>(() => {});
  const promptRef = useRef<HTMLParagraphElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  /** Prazo (Date.now) da pergunta com tempo, fixado quando ela aparece. */
  const deadlineRef = useRef(0);

  useIdleAudioPreload();

  const q = qs?.[index];
  const answered = answers.length > index;
  const answer = answered ? answers[index] : undefined;

  /** Descarta o som atual: o que toca se cala e o que ainda carrega não chega a soar. */
  function silence() {
    tokenRef.current++;
    silenceRef.current();
  }

  // desmontar (sair da página, trocar de opção) cala tudo; nada é gravado
  useEffect(() => silence, []);

  /** Toca a pergunta ou, já respondida, uma das opções para comparar: só o último pedido vale. */
  function play(spec: QuizAudio | undefined) {
    silence();
    if (!spec) {
      setAudio('ok');
      return;
    }
    setAudio('loading');
    request(spec, tokenRef.current);
  }

  /**
   * Chamado direto do clique: o `start()` do áudio roda dentro do gesto. O motor agrupa um pedido
   * feito enquanto o anterior ainda carrega (devolve a MESMA promessa); nesse caso as notas deste
   * não foram agendadas, então pede de novo antes de liberar as opções.
   */
  function request(spec: QuizAudio, token: number) {
    const sound = playExclusive(() =>
      spec.mode === 'chords'
        ? playChords(spec.chords, { gapMs: spec.gapMs })
        : playNotes(spec.midis, spec.mode),
    );
    silenceRef.current = sound.silence;
    const p = sound.result;
    const coalesced = p === lastPlay;
    lastPlay = p;
    void p.then((r) => {
      if (token !== tokenRef.current) return;
      if (coalesced) request(spec, token);
      else setAudio(r.ok ? 'ok' : 'failed');
    });
  }

  function present(question: QuizQuestion) {
    setRemainingMs(question.timeLimitMs ?? null);
    // o prazo conta de quando a pergunta aparece: "Ouvir de novo" não reinicia o relógio
    deadlineRef.current = Date.now() + (question.timeLimitMs ?? 0);
    play(question.audio);
  }

  function startRound() {
    const round = build(makeRng(Date.now()));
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
    const wrong = qs.flatMap((question, i) => {
      const given = answers[i] ?? null;
      return given === question.answer ? [] : [{ question, answer: given }];
    });
    const round = { correct: qs.length - wrong.length, total: qs.length, wrong };
    silence();
    onFinish?.(round);
    setResult(round);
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
    if (Number.isInteger(n) && n >= 1 && n <= MAX_KEYS && !answered) {
      const option = q.options[n - 1];
      if (option) {
        e.preventDefault();
        choose(option.value);
      }
    }
  }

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
        {status}
        <button
          ref={startRef}
          type="button"
          className={styles.primary}
          onClick={startRound}
          onPointerDown={preloadAudio ? () => void preloadSamples() : undefined}
          onFocus={preloadAudio ? () => void preloadSamples() : undefined}
        >
          {result ? 'Nova rodada' : 'Começar rodada'}
        </button>
        {result && renderResult?.(result)}
      </div>
    );
  }

  const correctLabel = q.options.find((o) => o.value === q.answer)?.label ?? q.answer;
  // errou: dá para comparar o que escolheu com o certo, se a pergunta traz o som das opções
  const comparisons =
    answered && answer !== q.answer
      ? [
          { lead: 'Ouvir a sua resposta', value: answer },
          { lead: 'Ouvir a certa', value: q.answer },
        ].flatMap(({ lead, value }) => {
          const spec = value == null ? undefined : q.optionAudio?.[value];
          const label = q.options.find((o) => o.value === value)?.label;
          return spec && label ? [{ text: `${lead}: ${label}`, spec }] : [];
        })
      : [];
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
          onClick={() => play(q.audio)}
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
                  {i < MAX_KEYS ? i + 1 : ''}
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

      {comparisons.length > 0 && (
        <div className={styles.actions}>
          {comparisons.map((c) => (
            <button
              key={c.text}
              type="button"
              className={`${styles.secondary} ${styles.compare}`}
              // o clique do mouse não tira o foco de "Próxima"; pelo teclado, o Tab chega aqui normalmente
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => play(c.spec)}
            >
              <span aria-hidden="true">▶ </span>
              {c.text}
            </button>
          ))}
        </div>
      )}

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
