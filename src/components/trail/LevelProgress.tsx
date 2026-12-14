import { useStore } from '@nanostores/react';
import { levelDoneCount, type Criterion } from '../../lib/trailProgress';
import { $progress } from '../../stores/progress';
import styles from './LevelProgress.module.css';

export interface LevelProgressProps {
  criteria: Criterion[];
}

export function LevelProgress({ criteria }: LevelProgressProps) {
  const progress = useStore($progress);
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
