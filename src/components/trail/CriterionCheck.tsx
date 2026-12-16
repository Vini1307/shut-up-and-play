import { useStore } from '@nanostores/react';
import {
  distinctDays,
  EXEC_DAYS_REQUIRED,
  isCriterionDone,
  isMarkedToday,
  type Criterion,
} from '../../lib/trailProgress';
import { toolPath } from '../../lib/trail';
import { url } from '../../lib/url';
import { $progress, markCriterionToday, unmarkCriterionToday } from '../../stores/progress';
import styles from './CriterionCheck.module.css';
import { Quiz } from './Quiz';

export interface CriterionCheckProps {
  criterion: Criterion;
}

export function CriterionCheck({ criterion }: CriterionCheckProps) {
  if (criterion.kind === 'quiz') {
    return (
      <Quiz
        criterionId={criterion.id}
        minScore={criterion.minScore}
        rounds={criterion.rounds}
        questions={criterion.questions}
      />
    );
  }
  return <ExecutionCheck criterion={criterion} />;
}

function ExecutionCheck({ criterion }: { criterion: Extract<Criterion, { kind: 'execucao' }> }) {
  const progress = useStore($progress);
  const marked = isMarkedToday(progress, criterion.id, new Date());
  const days = Math.min(distinctDays(progress.criteria[criterion.id] ?? []), EXEC_DAYS_REQUIRED);
  const done = isCriterionDone(criterion, progress);

  function toggle() {
    if (marked) unmarkCriterionToday(criterion.id);
    else markCriterionToday(criterion.id);
  }

  return (
    <div className={styles.check}>
      <div className={styles.row}>
        <button type="button" className={styles.toggle} aria-pressed={marked} onClick={toggle}>
          <span className={styles.box} aria-hidden="true">
            {marked ? '✓' : ''}
          </span>
          Consegui hoje
        </button>
        <span className={styles.days}>
          Dias cumpridos: {days} de {EXEC_DAYS_REQUIRED}
        </span>
        {done && <span className={styles.badge}>Cumprido ✓</span>}
      </div>
      {criterion.tools !== undefined ? (
        <ul className={styles.tools}>
          {criterion.tools.map((t) => (
            <li key={t.tool}>
              <a className={styles.link} href={url(toolPath(t.tool))}>
                {t.label}
              </a>
            </li>
          ))}
        </ul>
      ) : (
        criterion.bpm !== undefined && (
          <a className={styles.link} href={url(`/metronomo/?bpm=${criterion.bpm}`)}>
            Abrir metrônomo a {criterion.bpm} BPM
          </a>
        )
      )}
      <p className={styles.rule}>
        Vale quando você consegue em {EXEC_DAYS_REQUIRED} dias diferentes: assim não passa por sorte.
      </p>
    </div>
  );
}
