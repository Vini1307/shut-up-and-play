import { useStore } from '@nanostores/react';
import { pause, streak, withSession, type Session, type TrainingLevel } from '../../lib/training';
import { localDay, TRACK_LABELS } from '../../lib/trailProgress';
import { url } from '../../lib/url';
import { $training } from '../../stores/training';
import { NoteEditor } from '../diary/NoteEditor';
import { CriterionCheck } from '../trail/CriterionCheck';
import styles from './training.module.css';

export interface TrainingSummaryProps {
  levels: TrainingLevel[];
  session: Session;
}

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Fim do treino, e o bloco de fechamento do de 60 min: minutos, dias seguidos, os critérios e a nota do dia. */
export function TrainingSummary({ levels, session }: TrainingSummaryProps) {
  const { history, session: open } = useStore($training);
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
      <section className={styles.dayNote} aria-labelledby="nota-do-dia">
        <h4 id="nota-do-dia">Nota do dia, se quiser</h4>
        {/* o dia em que o treino começou, como no histórico */}
        <NoteEditor date={localDay(new Date(session.startedAt))} label="O que saiu e o que travou?" />
        {/* no bloco de fechamento o treino ainda corre: o link tiraria a pessoa dele */}
        {!open && (
          <a className={styles.diaryLink} href={url('/diario/')}>
            Ver o diário de treino
          </a>
        )}
      </section>
    </div>
  );
}
