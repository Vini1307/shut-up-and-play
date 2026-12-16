import { useStore } from '@nanostores/react';
import { useEffect, useRef, useState } from 'react';
import { playNotes, preloadAudio } from '../../audio/engine';
import { createMetronomeEngine, type MetronomeEngine } from '../../audio/metronome/engine';
import { parseParams, type MetronomeParams } from '../../audio/metronome/params';
import { toolPath } from '../../lib/trail';
import { localDay } from '../../lib/trailProgress';
import {
  blockDrill,
  blockElapsed,
  blockSong,
  bpmDown,
  bpmUp,
  goTo,
  pause,
  play,
  startBpm,
  tick,
  type Session,
  type TrainingLevel,
} from '../../lib/training';
import { url } from '../../lib/url';
import { keepScreenOn } from '../../lib/wakeLock';
import { saveBpmPoint } from '../../stores/diary';
import { $training, saveBpm, saveSession } from '../../stores/training';
import { Quiz } from '../trail/Quiz';
import { blockGoal, blockQuiz, blockTitle, clock } from './blockText';
import styles from './training.module.css';
import { TrainingSummary } from './TrainingSummary';

export interface TrainingRunProps {
  levels: TrainingLevel[];
  /** A sessão de `$training`: toda mudança passa por `saveSession`. */
  session: Session;
  /** Todo toque no treino, antes da ação dele: é a chance de liberar o áudio no gesto. */
  onTap: () => void;
  /** Antes de a sessão pausada voltar a andar: `false` se ela era de outro dia e foi encerrada. */
  canResume: (at: number) => boolean;
  onFinish: () => void;
}

const TICK_MS = 250;
const SAVE_MS = 5000;
/** Tempo seguido com o metrônomo tocando no mesmo BPM para o diário guardar esse BPM. */
const DIARY_BPM_MS = 30_000;
/** Dois toques curtos: Mi e Lá, acima da região dos exercícios. */
const CHIME = [76, 81];
const CHIME_GAP_MS = 350;
/** No treino de 60 min, o fim do aquecimento é sem olhar para a mão. */
const BLIND_MS = 2 * 60_000;

const CHIME_FAILED = 'Os dois toques curtos do fim do bloco não soaram. O treino segue: acompanhe o tempo pela tela.';
const BLIND = 'Agora sem olhar para a mão';
const METRONOME_FAILED = 'O metrônomo não ligou. O treino segue sem ele, ou tente de novo.';

/** Um bloco por vez: objetivo, tempo, pausa e metrônomo em letra enorme; o resto embaixo, menor. */
export function TrainingRun({ levels, session, onTap, canResume, onFinish }: TrainingRunProps) {
  const { bpm: savedBpm } = useStore($training);
  const [now, setNow] = useState(() => Date.now());
  const [metronomeOn, setMetronomeOn] = useState(false);
  const [soundError, setSoundError] = useState('');
  const [announcement, setAnnouncement] = useState('');
  const [confirming, setConfirming] = useState(false);
  const engineRef = useRef<MetronomeEngine | null>(null);
  const metronomeRef = useRef(false);
  /** O metrônomo estava ligado ao pausar. */
  const resumeRef = useRef(false);
  /** O metrônomo está de fato tocando neste BPM, deste exercício, desde `since` (relógio de parede). */
  const playingRef = useRef<{ drillId: string; bpm: number; since: number } | null>(null);
  const runRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLButtonElement>(null);
  const goalRef = useRef<HTMLHeadingElement>(null);
  const endRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);

  const { blocks, index } = session;
  const block = blocks[index]!;
  const running = session.runningSince !== null;
  const last = index === blocks.length - 1;
  const left = block.seconds * 1000 - blockElapsed(session, now);
  const over = left <= 0;
  const drill = blockDrill(levels, block);
  const song = blockSong(levels, block);
  const quiz = blockQuiz(levels, block);
  const bpm = drill ? startBpm(drill, block.kind, savedBpm[drill.id]) : null;
  const params: MetronomeParams | null =
    drill?.metronome !== undefined && bpm !== null ? { ...parseParams(drill.metronome).params, bpm } : null;
  const blind =
    block.kind === 'aquecimento' && blocks.some((b) => b.kind === 'fechamento') && left <= BLIND_MS && !over;

  /** O exercício e o BPM da tela agora: podem mudar enquanto o áudio carrega. */
  const shown = useRef({ drillId: drill?.id, bpm });
  shown.current = { drillId: drill?.id, bpm };

  function stopMetronome() {
    metronomeRef.current = false;
    playingRef.current = null;
    engineRef.current?.stop();
    setMetronomeOn(false);
  }

  async function startMetronome(p: MetronomeParams) {
    setSoundError('');
    // marca antes de esperar o áudio: um segundo toque durante o arranque desliga
    metronomeRef.current = true;
    setMetronomeOn(true);
    engineRef.current ??= createMetronomeEngine();
    const result = await engineRef.current.start(p);
    // só depois de soar: o BPM do diário nunca vem de um metrônomo que não ligou
    const { drillId, bpm: current } = shown.current;
    if (result.ok && metronomeRef.current && drillId !== undefined && current !== null) {
      playingRef.current = { drillId, bpm: current, since: Date.now() };
    }
    if (result.ok || !metronomeRef.current) return;
    stopMetronome();
    setSoundError(METRONOME_FAILED);
  }

  // o exercício mudou (aqui ou em outra aba) ou a tela saiu: o metrônomo dele para
  useEffect(() => {
    return () => {
      resumeRef.current = false;
      stopMetronome();
    };
  }, [index, drill?.id]);

  useEffect(() => {
    if (metronomeRef.current && params) engineRef.current?.update(params);
    // BPM novo: a conta recomeça
    if (playingRef.current && params) playingRef.current = { ...playingRef.current, bpm: params.bpm, since: Date.now() };
  }, [bpm]);

  /** 30 s seguidos tocando o mesmo BPM: o ponto do dia. Falha de gravação não interrompe o treino. */
  function recordPlayed(at: number) {
    const playing = playingRef.current;
    if (!playing) return;
    // o relógio do aparelho voltou: conta de novo a partir daqui
    if (at < playing.since) playing.since = at;
    if (at - playing.since < DIARY_BPM_MS) return;
    // o dia em que o treino começou, como os minutos e a nota
    saveBpmPoint({ date: localDay(new Date(session.startedAt)), drillId: playing.drillId, bpm: playing.bpm });
  }

  async function chime() {
    const result = await playNotes(CHIME, 'sequence', { gapMs: CHIME_GAP_MS });
    setSoundError(result.ok ? '' : CHIME_FAILED);
  }

  // o tempo acabou com o foco num botão que sumiu: ele vai para o principal
  const hadFocus = useRef(false);
  useEffect(() => {
    if (hadFocus.current && document.activeElement === document.body) mainRef.current?.focus({ preventScroll: true });
    hadFocus.current = false;
  }, [index, over]);

  useEffect(() => {
    if (blind) setAnnouncement(BLIND);
  }, [blind]);

  /** Confere o relógio; a sessão vem sempre do store, nunca de uma cópia desta tela. */
  function beat(at: number) {
    const { session: current } = $training.get();
    if (!current) return;
    const { session: next, event } = tick(current, at);
    if (event === null) return;
    hadFocus.current = runRef.current?.contains(document.activeElement) ?? false;
    stopMetronome();
    saveSession(next, at);
    setAnnouncement(
      event === 'advance' ? `${blockTitle(next.blocks, next.index)}. ${blockGoal(levels, next.blocks[next.index]!)}` : '',
    );
    // no quiz de ouvido, outro som atrapalharia a pergunta
    if (current.blocks[current.index]!.kind !== 'ouvido') void chime();
  }
  const beatRef = useRef(beat);
  beatRef.current = beat;
  const recordPlayedRef = useRef(recordPlayed);
  recordPlayedRef.current = recordPlayed;

  // com o timer andando: relógio, gravação a cada 5 s e tela acesa; parou (aqui ou em outra aba), tudo para
  useEffect(() => {
    if (!running) return;
    const wake = keepScreenOn();
    // metrônomo ligado na pausa: os 30 s só valem com o timer andando
    if (playingRef.current) playingRef.current = { ...playingRef.current, since: Date.now() };
    let savedAt = Date.now();
    const id = setInterval(() => {
      const at = Date.now();
      beatRef.current(at);
      recordPlayedRef.current(at);
      setNow(at);
      if (at - savedAt < SAVE_MS) return;
      savedAt = at;
      saveRunning();
    }, TICK_MS);
    return () => {
      clearInterval(id);
      wake.release();
      stopMetronome();
    };
  }, [running]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') saveRunning();
    };
    // sair da página (fechar, trocar de rota) para o som
    const onLeave = () => {
      saveRunning();
      stopMetronome();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onLeave);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onLeave);
    };
  }, []);

  // bloco novo: o objetivo volta para o topo da tela, onde dá para ler de longe
  const shownIndex = useRef(index);
  useEffect(() => {
    if (shownIndex.current === index) return;
    shownIndex.current = index;
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [index]);

  function toggle() {
    const at = Date.now();
    setNow(at);
    if (running) {
      resumeRef.current = metronomeRef.current;
      stopMetronome();
      saveSession(pause(session, at), at);
      return;
    }
    if (!canResume(at)) return;
    saveSession(play(session, at), at);
    if (resumeRef.current && !metronomeRef.current && params) void startMetronome(params);
    resumeRef.current = false;
  }

  function go(to: number) {
    const at = Date.now();
    stopMetronome();
    if (over && !running && !canResume(at)) return;
    // com o tempo do bloco esgotado a sessão está parada: ir para o próximo é seguir treinando
    const next = over ? play(goTo(session, to, at), at) : goTo(session, to, at);
    setNow(at);
    saveSession(next, at);
    // o foco no objetivo já o lê: o status fica calado
    setAnnouncement('');
    goalRef.current?.focus({ preventScroll: true });
  }

  function changeBpm(next: number) {
    saveBpm(drill!.id, next);
    setAnnouncement(`${next} BPM`);
  }

  function toggleMetronome(p: MetronomeParams) {
    resumeRef.current = false;
    if (metronomeRef.current) stopMetronome();
    else void startMetronome(p);
  }

  function end() {
    if (block.kind === 'fechamento') onFinish();
    else setConfirming(true);
  }

  // a pergunta toma o lugar dos botões: o foco vai para ela e, desistindo, volta para "Encerrar"
  const asked = useRef(false);
  useEffect(() => {
    if (confirming) {
      confirmRef.current?.querySelector('button')?.focus({ preventScroll: true });
      confirmRef.current?.scrollIntoView({ block: 'center', behavior: 'instant' });
    } else if (asked.current) endRef.current?.focus();
    asked.current = confirming;
  }, [confirming]);

  const main = !over
    ? { label: running ? 'Pausar' : 'Continuar', action: toggle }
    : last
      ? { label: 'Encerrar treino', action: onFinish }
      : { label: 'Próximo bloco', action: () => go(index + 1) };
  const counts = pause(session, now).done.length > 0;
  const overText = `${last ? 'O tempo do treino acabou.' : 'O tempo deste bloco acabou.'}${quiz ? ' Termine o quiz com calma.' : ''}`;
  const links = [
    // afinar vem antes de tocar
    ...(song?.tuning ? [{ href: url(song.tuning.path), text: 'Ver como é a afinação' }] : []),
    ...(drill?.tool ? [{ href: url(toolPath(drill.tool.tool)), text: drill.tool.label }] : []),
    ...(drill ? [{ href: url(`/conceitos/${drill.conceptId}/`), text: 'Entender o exercício' }] : []),
    ...(song ? [{ href: url(song.path), text: 'Abrir a página da música' }] : []),
  ];

  return (
    <div ref={runRef} className={styles.run} onClickCapture={onTap}>
      <div className={styles.head}>
        <div className={styles.neck} aria-hidden="true">
          {blocks.map((b, i) => (
            <span key={i} style={{ flexGrow: b.seconds }} data-state={i < index ? 'past' : undefined}>
              {i === index && (
                <span style={{ transform: `scaleX(${Math.min(1, 1 - left / (b.seconds * 1000))})` }} />
              )}
            </span>
          ))}
        </div>
        <p className={styles.blockTitle}>{blockTitle(blocks, index)}</p>
        <h3 ref={goalRef} tabIndex={-1} className={styles.goal}>
          {/* `1-2-3-4` não quebra no hífen */}
          {blockGoal(levels, block)
            .split(/(\d(?:-\d)+,?)/)
            .map((part, i) => (i % 2 ? <span key={i}>{part}</span> : part))}
        </h3>
        {song && (
          <p className={styles.song}>
            <span>{song.artist}</span>
            <span className={styles.section}>{song.section}</span>
            {song.tuning && <span>Afinação: {song.tuning.name}</span>}
          </p>
        )}
        {blind && <p className={styles.callout}>{BLIND}</p>}
        {/* regiões vivas sempre montadas: o fim do tempo também se vê; o resto já está na tela */}
        <p role="status" data-testid="fim-do-tempo" className={over ? styles.callout : 'visually-hidden'}>
          {over && overText}
        </p>
        <p role="status" data-testid="anuncio" className="visually-hidden">
          {announcement}
        </p>
      </div>

      <div className={styles.controls}>
        <div className={styles.timeRow}>
          <p role="timer" aria-label="Tempo que falta no bloco" className={styles.time}>
            {clock(left)}
          </p>
          {/* um botão só: quando o tempo acaba, o foco continua nele */}
          <button ref={mainRef} type="button" className={styles.primary} onClick={main.action}>
            {main.label}
          </button>
        </div>

        {params && (
          <section className={styles.metronome} aria-label="Metrônomo">
            <p className={styles.bpm}>
              <span className={styles.bpmNumber} data-testid="bpm">
                {params.bpm}
              </span>{' '}
              BPM
            </p>
            <button
              type="button"
              className={styles.metronomeToggle}
              data-on={metronomeOn}
              onPointerDown={() => void preloadAudio()}
              onClick={() => toggleMetronome(params)}
            >
              {metronomeOn ? 'Desligar metrônomo' : 'Ligar metrônomo'}
            </button>
            <button type="button" className={styles.secondary} onClick={() => changeBpm(bpmDown(params.bpm))}>
              Errei 2 seguidas: −10%
            </button>
            <button type="button" className={styles.secondary} onClick={() => changeBpm(bpmUp(params.bpm))}>
              3 limpas: +4
            </button>
          </section>
        )}
        <p role="alert" className={soundError ? styles.alert : 'visually-hidden'}>
          {soundError}
        </p>
      </div>

      <div className={styles.details}>
        {drill && (
          <section>
            <h4>Como fazer</h4>
            <p>{drill.how}</p>
          </section>
        )}
        {song && <p>Trabalhe o trecho que ainda não sai, não a música inteira.</p>}
        {links.length > 0 && (
          <ul className={styles.links} role="list">
            {links.map((l) => (
              <li key={l.href}>
                {/* a outra aba pode ter metrônomo: o daqui para, e o timer segue */}
                <a href={l.href} target="_blank" rel="noopener" onClick={stopMetronome}>
                  {l.text} (abre em outra aba)
                </a>
              </li>
            ))}
          </ul>
        )}
        {quiz && (
          <section className={styles.quiz}>
            <h4>{block.kind === 'ouvido' ? 'Quiz de Ouvido' : 'Nos 3 minutos finais: quiz de Teoria'}</h4>
            <p>{quiz.text}</p>
            <Quiz
              key={index}
              criterionId={quiz.id}
              minScore={quiz.minScore}
              rounds={quiz.rounds}
              questions={quiz.questions}
            />
          </section>
        )}
        {block.kind === 'fechamento' && <TrainingSummary levels={levels} session={session} />}
      </div>

      {confirming ? (
        <div ref={confirmRef} className={styles.confirm} role="group" aria-labelledby="encerrar-agora">
          <p id="encerrar-agora">
            Encerrar o treino agora?{' '}
            {counts
              ? 'O que você já fez conta no seu dia.'
              : 'Nenhum bloco chegou à metade, então este treino não vai contar.'}
          </p>
          <div className={styles.row}>
            <button type="button" className={styles.secondary} onClick={() => setConfirming(false)}>
              Voltar ao treino
            </button>
            <button type="button" className={styles.secondary} onClick={onFinish}>
              Encerrar agora
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.nav}>
          {index > 0 && (
            <button type="button" className={styles.secondary} onClick={() => go(index - 1)}>
              Bloco anterior
            </button>
          )}
          {!last && !over && (
            <button type="button" className={styles.secondary} onClick={() => go(index + 1)}>
              Próximo bloco
            </button>
          )}
          {!(over && last) && (
            <button ref={endRef} type="button" className={styles.secondary} onClick={end}>
              Encerrar treino
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** Acerta e grava o tempo da sessão, se ela está andando. */
function saveRunning() {
  const { session } = $training.get();
  if (session && session.runningSince !== null) saveSession(session);
}
