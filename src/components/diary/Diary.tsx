import { useStore } from '@nanostores/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { bpmSeries, bpmSummary, diaryDays, formatDay, splitAtGaps, type DiaryDay, type DiaryDrill, type Series } from '../../lib/diaryView';
import { streak, type HistoryEntry } from '../../lib/training';
import { localDay } from '../../lib/trailProgress';
import { url } from '../../lib/url';
import { $diary, $unsavedNotes } from '../../stores/diary';
import { $training } from '../../stores/training';
import { BLOCK_LABELS } from '../training/blockText';
import { BpmChart } from './BpmChart';
import styles from './Diary.module.css';
import { NoteEditor } from './NoteEditor';

export interface DiaryProps {
  /** Exercícios dos níveis publicados. */
  drills: DiaryDrill[];
}

const FIRST_DAYS = 7;
const MORE_DAYS = 30;

const count = (n: number, one: string, many: string) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;

/** O dia de hoje; confere de novo quando a pessoa volta à aba. */
function useToday(): string {
  const [today, setToday] = useState(() => localDay(new Date()));
  useEffect(() => {
    const check = () => setToday(localDay(new Date()));
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);
  return today;
}

/** Diário de treino: resumo, BPM de um exercício por vez, os dias e a nota de hoje. */
export function Diary({ drills }: DiaryProps) {
  const diary = useStore($diary);
  const { history } = useStore($training);
  const today = useToday();
  const days = useMemo(() => diaryDays(history, diary, drills), [history, diary, drills]);
  const series = useMemo(() => bpmSeries(diary, drills), [diary, drills]);
  // fora da lista: com a nota pode ir embora o dia, ou a lista inteira
  const [deleted, setDeleted] = useState('');
  const message = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (deleted) message.current?.focus();
  }, [deleted]);

  return (
    <div className={styles.diary}>
      {days.length === 0 ? (
        <Empty />
      ) : (
        <>
          {history.length > 0 && <Numbers history={history} />}
          <Bpm series={series} today={today} />
        </>
      )}
      <p ref={message} tabIndex={-1} role="status" className={deleted ? styles.message : 'visually-hidden'}>
        {deleted}
      </p>
      {days.length > 0 && <Days days={days} today={today} onNoteDeleted={setDeleted} />}
      <section aria-labelledby="nota-de-hoje">
        <h3 id="nota-de-hoje">Nota de hoje, {formatDay(today, today)}</h3>
        <NoteEditor key={today} date={today} label="O que saiu e o que travou?" />
      </section>
      {days.length > 0 && (
        <div>
          <p>Tudo isto fica só neste navegador.</p>
          <a className={styles.link} href={url('/trilha/#progresso')}>
            Salvar o progresso num arquivo
          </a>
        </div>
      )}
    </div>
  );
}

function Empty() {
  return (
    <section className={styles.empty} aria-labelledby="diario-vazio">
      <h3 id="diario-vazio">Seu diário começa aqui</h3>
      <p>Aqui vão aparecer os seus dias de treino, o BPM de cada exercício num gráfico e as suas notas.</p>
      <p>
        Para começar, escolha um exercício do Treino de hoje e deixe o metrônomo ligado por 30 segundos, sem mudar o
        BPM. Pronto: o primeiro ponto está guardado.
      </p>
      <a className={styles.start} href={url('/treino/')}>
        Abrir o Treino de hoje
      </a>
      <p>O histórico começa agora e fica só neste navegador.</p>
      <a className={styles.link} href={url('/trilha/#progresso')}>
        Salvar o progresso num arquivo
      </a>
    </section>
  );
}

function Numbers({ history }: { history: HistoryEntry[] }) {
  const inRow = streak(history, new Date());
  const minutes = history.reduce((sum, h) => sum + h.minutes, 0);
  return (
    <section aria-labelledby="resumo">
      <h3 id="resumo" className="visually-hidden">
        Resumo
      </h3>
      <ul className={styles.numbers} role="list">
        <li>{count(history.length, 'dia de treino', 'dias de treino')}</li>
        {inRow > 0 && <li>{count(inRow, 'dia seguido', 'dias seguidos')}</li>}
        <li>{count(Math.round(minutes), 'minuto', 'minutos')}</li>
      </ul>
    </section>
  );
}

function Bpm({ series, today }: { series: Series[]; today: string }) {
  const [chosen, setChosen] = useState('');
  const id = useId();
  const current = series.find((s) => s.id === chosen) ?? series[0];
  return (
    <section aria-labelledby="bpm">
      <h3 id="bpm">BPM por exercício</h3>
      {current ? (
        <>
          <div className={styles.picker}>
            <label htmlFor={id}>Exercício</label>
            <select id={id} value={current.id} onChange={(e) => setChosen(e.target.value)}>
              {series.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.level === undefined ? s.name : `Nível ${s.level}: ${s.name}`}
                </option>
              ))}
            </select>
          </div>
          {current.points.length === 1 ? (
            <OnePoint series={current} today={today} />
          ) : (
            <Evolution key={current.id} series={current} today={today} />
          )}
        </>
      ) : (
        <>
          <p>
            O histórico de BPM começa agora. Num exercício do treino, deixe o metrônomo ligado por 30 segundos, sem mudar
            o BPM, e o primeiro ponto aparece aqui.
          </p>
          <a className={styles.link} href={url('/treino/')}>
            Abrir o Treino de hoje
          </a>
        </>
      )}
    </section>
  );
}

function OnePoint({ series: { points, level, target }, today }: { series: Series; today: string }) {
  const { bpm, date } = points[0]!;
  return (
    <div className={styles.card}>
      <p>
        <strong className={styles.big}>{bpm} BPM</strong> em {formatDay(date, today)}
      </p>
      {target !== undefined && (
        <p>
          Meta do nível {level}: {target} BPM.
        </p>
      )}
      <p className={styles.hint}>O gráfico aparece quando houver BPM de outro dia.</p>
    </div>
  );
}

function Evolution({ series: { points, level, target }, today }: { series: Series; today: string }) {
  const summary = useId();
  const hasGap = splitAtGaps(points).length > 1;
  return (
    <div className={styles.card}>
      <p id={summary} className={styles.summary}>
        {bpmSummary(points)}
      </p>
      <BpmChart points={points} target={target} today={today} describedBy={summary} />
      {target !== undefined && (
        <p className={styles.hint}>
          Linha tracejada: a meta do nível {level}, {target} BPM.
        </p>
      )}
      {hasGap && (
        <p className={styles.hint}>A linha para quando você passa mais de 2 semanas sem este exercício.</p>
      )}
      <details className={styles.details}>
        <summary>Ver os números em tabela</summary>
        <div className={styles.scroll} tabIndex={0} role="group" aria-label="Tabela de BPM">
          <table>
            <thead>
              <tr>
                <th scope="col">Dia</th>
                <th scope="col">BPM</th>
              </tr>
            </thead>
            <tbody>
              {[...points].reverse().map((p) => (
                <tr key={p.date}>
                  <th scope="row">{formatDay(p.date, today)}</th>
                  <td>{p.bpm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

function Days({ days, today, onNoteDeleted }: { days: DiaryDay[]; today: string; onNoteDeleted: (message: string) => void }) {
  const [shown, setShown] = useState(FIRST_DAYS);
  const list = useRef<HTMLOListElement>(null);
  /** Primeiro dia que o botão trouxe: o foco vai para ele. */
  const firstNew = useRef<number | null>(null);

  useEffect(() => {
    if (firstNew.current === null) return;
    list.current?.children[firstNew.current]?.querySelector('h4')?.focus();
    firstNew.current = null;
  }, [shown]);

  const more = Math.min(MORE_DAYS, days.length - shown);
  return (
    <section aria-labelledby="dias">
      <h3 id="dias">Dias</h3>
      <ol ref={list} className={styles.days} role="list">
        {days.slice(0, shown).map((d) => (
          <Day
            key={d.date}
            day={d}
            today={today}
            onNoteDeleted={() => onNoteDeleted(`Nota de ${formatDay(d.date, today)} apagada.`)}
          />
        ))}
      </ol>
      {more > 0 && (
        <button
          type="button"
          className={styles.button}
          onClick={() => {
            firstNew.current = shown;
            setShown(shown + MORE_DAYS);
          }}
        >
          Ver mais {count(more, 'dia', 'dias')}
        </button>
      )}
    </section>
  );
}

function Day({ day, today, onNoteDeleted }: { day: DiaryDay; today: string; onNoteDeleted: () => void }) {
  const { date, minutes, blocks, bpm, note } = day;
  const when = formatDay(date, today);
  const unsaved = useStore($unsavedNotes).includes(date);
  return (
    <li className={styles.day}>
      <h4 tabIndex={-1}>
        {date === today && 'Hoje, '}
        {when}
      </h4>
      {blocks.length > 0 && (
        <p>
          <strong>{count(Math.round(minutes), 'minuto', 'minutos')}</strong>
          <span className={styles.blocks}>{blocks.map((b) => BLOCK_LABELS[b]).join(', ')}</span>
        </p>
      )}
      {bpm.length > 0 && (
        <ul className={styles.bpms} role="list">
          {bpm.map((b) => (
            <li key={b.id}>
              <strong>{b.bpm} BPM</strong> {b.name}
              {b.level !== undefined && <span className={styles.level}> (nível {b.level})</span>}
            </li>
          ))}
        </ul>
      )}
      {note !== undefined &&
        (date === today ? (
          // a de hoje se edita na seção dela, logo abaixo
          <p className={styles.note}>
            {note}
            {unsaved && <span className={styles.level}> (não gravada)</span>}
          </p>
        ) : (
          <NoteEditor date={date} label={`Nota de ${when}`} suffix={` de ${when}`} onDeleted={onNoteDeleted} />
        ))}
    </li>
  );
}
