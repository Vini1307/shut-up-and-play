import { useStore } from '@nanostores/react';
import { pause, streak, withSession, type Session, type TrainingLevel } from '../../lib/training';
import { TRACK_LABELS } from '../../lib/trailProgress';
import { $training } from '../../stores/training';
import { CriterionCheck } from '../trail/CriterionCheck';
import styles from './training.module.css';

export interface TrainingSummaryProps {
  levels: TrainingLevel[];
  session: Session;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Fim do treino, e o bloco de fechamento do de 60 min: minutos, dias seguidos e os critérios. */
export function TrainingSummary({ levels, session }: TrainingSummaryProps) {
  const { history } = useStore($training);
  const now = Date.now();
  const settled = pause(session, now);
  const days = streak(withSession(history, settled, new Date(now)), new Date(now));
  // o nível vem dos blocos, não do progresso: cumprir um critério aqui não troca o cartão
  const levelOf = (kind: 'acordes' | 'aquecimento') =>
    levels.find((l) => l.level === session.blocks.find((b) => b.kind === kind)?.level);
  const criteria = [
    { track: 'acordes-ritmo', level: levelOf('acordes') },
    { track: 'riffs-solo', level: levelOf('aquecimento') },
  ] as const;

  return (
    <div className={styles.summary}>
      <ul className={styles.numbers} role="list">
        <li>{count(Math.round(settled.trainedMs / 60_000), 'minuto', 'minutos')}</li>
        {days > 0 && <li>{count(days, 'dia de treino', 'dias seguidos')}</li>}
      </ul>
      <p>Já consegue o que o nível pede? Marque só o que saiu hoje.</p>
      <div className={styles.criteria}>
        {criteria.map(
          ({ track, level }) =>
            level && (
              <section key={track} className={styles.criterion} aria-labelledby={`criterio-${track}`}>
                <h4 id={`criterio-${track}`}>
                  {TRACK_LABELS[track]}, nível {level.level}
                </h4>
                <p>{level.criteria[track].text}</p>
                <CriterionCheck criterion={level.criteria[track]} />
              </section>
            ),
        )}
      </div>
    </div>
  );
}
