import { useStore } from '@nanostores/react';
import { trailDoneText } from '../../lib/trail';
import { levelDoneCount, type Criterion } from '../../lib/trailProgress';
import { url } from '../../lib/url';
import { $progress } from '../../stores/progress';
import styles from './TrailDone.module.css';

export interface TrailDoneProps {
  /** Os critérios de todos os níveis publicados. */
  criteria: Criterion[];
  /** Quantos níveis são. */
  levels: number;
}

/** Parabéns a quem concluiu a trilha. Com critério em aberto, não mostra nada. Só `client:only`. */
export function TrailDone({ criteria, levels }: TrailDoneProps) {
  const progress = useStore($progress);
  if (levelDoneCount(criteria, progress) < criteria.length) return null;
  return (
    <section className={styles.done} aria-labelledby="trilha-completa">
      <h2 id="trilha-completa">Trilha completa</h2>
      <p>{trailDoneText(levels)}</p>
      <p className={styles.links}>
        <a href={url('/treino/')}>Treino de hoje</a>
        <a href={url('/musicas/')}>Músicas</a>
      </p>
    </section>
  );
}
