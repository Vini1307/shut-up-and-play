import { useStore } from '@nanostores/react';
import { useMemo, useState } from 'react';
import { preloadSamples } from '../../audio/engine';
import {
  blockElapsed,
  buildBlocks,
  currentLevel,
  MINUTES,
  withSession,
  type Block,
  type Minutes,
  type Session,
  type TrainingLevel,
} from '../../lib/training';
import { $progress } from '../../stores/progress';
import { $training } from '../../stores/training';
import { blockGoal, blockLabel, blockTitle, clock } from './blockText';
import styles from './training.module.css';

export interface TrainingSetupProps {
  levels: TrainingLevel[];
  /** Treino que ficou aberto. */
  session: Session | null;
  onStart: (minutes: Minutes, blocks: Block[]) => void;
  onResume: () => void;
}

/** Escolha do tempo, com os blocos do dia. Com um treino aberto, primeiro oferece continuar. */
export function TrainingSetup({ levels, session, onStart, onResume }: TrainingSetupProps) {
  const progress = useStore($progress);
  const { history } = useStore($training);
  const [another, setAnother] = useState(false);
  const [minutes, setMinutes] = useState<Minutes>(() =>
    currentLevel(levels, 'acordes-ritmo', progress) <= 1 ? 15 : 30,
  );
  const blocks = useMemo(() => {
    const now = new Date();
    // o treino aberto já conta no rodízio: ele entra no histórico quando o novo começar
    const past = session ? withSession(history, session, now) : history;
    return buildBlocks(minutes, levels, progress, past, now);
  }, [minutes, levels, progress, history, session]);

  if (session && !another) {
    const block = session.blocks[session.index]!;
    const left = block.seconds * 1000 - blockElapsed(session, Date.now());
    return (
      <section className={styles.saved} aria-labelledby="treino-aberto">
        <h3 id="treino-aberto" tabIndex={-1} className={styles.question}>
          Você tem um treino aberto
        </h3>
        <p>
          {blockTitle(session.blocks, session.index)}.{' '}
          {left > 0 ? `Faltam ${clock(left)} neste bloco.` : 'O tempo deste bloco acabou.'}
        </p>
        <p className={styles.savedGoal}>{blockGoal(levels, block)}</p>
        <div className={styles.row}>
          <button type="button" className={styles.primary} onPointerDown={() => void preloadSamples()} onClick={onResume}>
            Continuar o treino
          </button>
          <button type="button" className={styles.secondary} onClick={() => setAnother(true)}>
            Começar outro
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.setup} aria-labelledby="quanto-tempo">
      <h3 id="quanto-tempo" tabIndex={-1} className={styles.question}>
        Quanto tempo você tem hoje?
      </h3>
      <div className={styles.minutes} role="group" aria-labelledby="quanto-tempo">
        {MINUTES.map((m) => (
          <button
            key={m}
            type="button"
            className={styles.minute}
            aria-pressed={m === minutes}
            onClick={() => setMinutes(m)}
          >
            <span className={styles.minuteNumber}>{m}</span> min
          </button>
        ))}
      </div>
      <ol className={styles.plan} role="list" aria-label="Blocos do treino">
        {blocks.map((b, i) => (
          <li key={i}>
            <span className={styles.planTime}>{b.seconds / 60} min</span>
            <span className={styles.planLabel}>{blockLabel(b)}</span>
            <span className={styles.planGoal}>{blockGoal(levels, b)}</span>
          </li>
        ))}
      </ol>
      <button
        type="button"
        className={styles.primary}
        onPointerDown={() => void preloadSamples()}
        onClick={() => onStart(minutes, blocks)}
      >
        Começar o treino
      </button>
      {session && <p className={styles.note}>Ao começar, o treino que ficou aberto é encerrado.</p>}
    </section>
  );
}
