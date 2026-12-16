import { useStore } from '@nanostores/react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getLoadedTone, preloadAudio, preloadSamples } from '../../audio/engine';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { newSession, pause, play, type Block, type Minutes, type Session, type TrainingLevel } from '../../lib/training';
import { $training, finishSession, resumeSession, saveSession } from '../../stores/training';
import styles from './training.module.css';
import { TrainingRun } from './TrainingRun';
import { TrainingSetup } from './TrainingSetup';
import { TrainingSummary } from './TrainingSummary';

export interface TrainingToolProps {
  levels: TrainingLevel[];
}

type Screen = { kind: 'setup' } | { kind: 'run' } | { kind: 'summary'; session: Session };

/**
 * Libera o áudio no toque da pessoa e baixa as amostras: o aviso de fim de bloco toca minutos
 * depois, fora de qualquer gesto, e no WebKit um `start()` fora do gesto fica pendente. Sem o Tone
 * carregado, tenta assim que ele chegar; se não valer, o próximo toque no treino vale.
 */
function unlockAudio() {
  const start = () => void getLoadedTone()?.start().catch(() => {});
  if (getLoadedTone()) start();
  else void preloadAudio().then(start);
  void preloadSamples();
}

/** Volta ao topo e leva o foco ao título, para a tela nova não começar no meio. */
function showTop(heading: HTMLElement | null | undefined) {
  window.scrollTo({ top: 0, behavior: 'instant' });
  heading?.focus({ preventScroll: true });
}

/**
 * Treino de hoje: escolha, treino e fim. A sessão vive só em `$training`: se outra aba a encerra
 * ou troca, esta tela acompanha e não grava nada de volta.
 */
export function TrainingTool({ levels }: TrainingToolProps) {
  // fecha a sessão de outro dia antes da primeira leitura
  useState(() => resumeSession(levels));
  const { session } = useStore($training);
  const [screen, setScreen] = useState<Screen>({ kind: 'setup' });
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef<Screen['kind']>('setup');
  useIdleAudioPreload();

  // a sessão acabou em outra aba
  if (screen.kind === 'run' && !session) setScreen({ kind: 'setup' });

  // no treino e no fim, a página mostra só a ilha; com um treino aberto, encurta o cabeçalho no
  // celular para "Continuar" aparecer sem rolar (CSS em pages/treino)
  const focus = screen.kind !== 'setup' ? 'so-treino' : session ? 'aberto' : null;
  useLayoutEffect(() => {
    if (focus === null) return;
    document.documentElement.setAttribute('data-training', focus);
    return () => document.documentElement.removeAttribute('data-training');
  }, [focus]);

  useEffect(() => {
    if (shown.current === screen.kind) return;
    shown.current = screen.kind;
    showTop(root.current?.querySelector('h3'));
  }, [screen.kind]);

  function start(minutes: Minutes, blocks: Block[]) {
    unlockAudio();
    finishSession();
    const now = Date.now();
    saveSession(newSession(minutes, blocks, now), now);
    setScreen({ kind: 'run' });
  }

  function resume() {
    unlockAudio();
    const now = Date.now();
    const saved = resumeSession(levels, now);
    if (!saved) return;
    saveSession(play(saved, now), now);
    setScreen({ kind: 'run' });
  }

  function finish() {
    const now = Date.now();
    const { session: last } = $training.get();
    if (!last) return;
    const ended = pause(last, now);
    setScreen(ended.done.length > 0 ? { kind: 'summary', session: ended } : { kind: 'setup' });
    finishSession(now);
  }

  return (
    <div ref={root} className={styles.training}>
      {screen.kind === 'run' && session ? (
        <TrainingRun levels={levels} session={session} onTap={unlockAudio} onFinish={finish} />
      ) : screen.kind === 'summary' ? (
        <div className={styles.finish}>
          <h3 tabIndex={-1} className={styles.poster}>
            Treino feito
          </h3>
          <TrainingSummary levels={levels} session={screen.session} />
          <button type="button" className={styles.secondary} onClick={() => setScreen({ kind: 'setup' })}>
            Montar outro treino
          </button>
        </div>
      ) : (
        <TrainingSetup levels={levels} session={session} onStart={start} onResume={resume} />
      )}
    </div>
  );
}
