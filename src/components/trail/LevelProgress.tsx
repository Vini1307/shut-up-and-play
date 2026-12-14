import { useStore } from '@nanostores/react';
import { useEffect } from 'react';
import { levelDoneCount, type Criterion } from '../../lib/trailProgress';
import { $progress, visit } from '../../stores/progress';
import styles from './LevelProgress.module.css';

export interface LevelProgressProps {
  criteria: Criterion[];
  /** Caminho sem base: quando presente, grava a página como "última visita" ao montar. */
  visitPath?: string;
  visitTitle?: string;
}

export function LevelProgress({ criteria, visitPath, visitTitle }: LevelProgressProps) {
  const progress = useStore($progress);
  useEffect(() => {
    if (visitPath) visit(visitPath, visitTitle ?? visitPath);
  }, [visitPath, visitTitle]);
  const done = levelDoneCount(criteria, progress);
  const total = criteria.length;
  return (
    <div className={styles.progress}>
      <p className={styles.text}>
        {done} de {total} critérios cumpridos
      </p>
      <div
        className={styles.bar}
        role="progressbar"
        aria-label="Critérios cumpridos"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
      >
        <div className={styles.fill} style={{ width: total ? `${(done / total) * 100}%` : '0%' }} />
      </div>
    </div>
  );
}
