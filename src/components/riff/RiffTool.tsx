import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_PARAMS, toSearch } from '../../audio/metronome/params';
import { chordPath, rootSlugForNote } from '../../lib/chordRoutes';
import { scalePath, scaleTitle } from '../../lib/scaleRoutes';
import { replaceSearch } from '../../lib/urlState';
import { url } from '../../lib/url';
import {
  RIFF_LEVELS,
  RIFF_SCALES,
  generateRiff,
  nextSeed,
  type Riff,
  type RiffLevel,
  type RiffOptions,
  type RiffScale,
} from '../../riff/generate';
import { MAX_RIFF_BPM, MIN_RIFF_BPM, readRiffParams, riffSearch } from '../../riff/params';
import { parseTab, tabSteps, type TabStep } from '../../tab';
import {
  ROOTS,
  getScaleType,
  getTuning,
  midiToNote,
  notePt,
  noteSymbol,
  parseChordSymbol,
  scaleNotes,
  scaleTonic,
  toPitchClass,
} from '../../theory';
import { TuningSelect } from '../chord/TuningSelect';
import { useSettings } from '../settings/useSettings';
import { Tab } from '../tab/Tab';
import styles from './RiffTool.module.css';

const LEVELS: Record<RiffLevel, string> = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil' };
/** Médio e difícil podem sair em 2 cordas: daí o "até". */
const LEVEL_HINTS: Record<RiffLevel, string> = {
  facil: 'Colcheias (2 notas por tempo) em 2 cordas, sem pausa.',
  medio: 'Colcheias (2 por tempo) e pausas, em até 3 cordas.',
  dificil: 'Semicolcheias (4 por tempo), em até 3 cordas.',
};
const BPM_STEP = 5;
const COPY_MESSAGE_MS = 4000;

const join = (items: string[]) => new Intl.ListFormat('pt-BR').format(items);

function Segments<T extends string | number>({ label, hint, items, value, onChange }: {
  label: string;
  hint?: string;
  items: readonly { id: T; name: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  const id = useId();
  return (
    <div className={styles.field} role="group" aria-labelledby={id}>
      <span id={id} className={styles.label}>
        {label}
      </span>
      <div className={styles.choices}>
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.choice}
            aria-pressed={item.id === value}
            onClick={() => onChange(item.id)}
          >
            {item.name}
          </button>
        ))}
      </div>
      {hint && <p className={styles.hint}>{hint}</p>}
    </div>
  );
}

function BpmField({ value, onChange }: { value: number; onChange: (bpm: number) => void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const nudge = (delta: number) => {
    setDraft(null);
    onChange(Math.min(MAX_RIFF_BPM, Math.max(MIN_RIFF_BPM, value + delta)));
  };
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        BPM
      </label>
      <div className={styles.choices}>
        <button type="button" className={styles.choice} aria-label={`Diminuir ${BPM_STEP} BPM`} onClick={() => nudge(-BPM_STEP)}>
          −{BPM_STEP}
        </button>
        <input
          id={id}
          type="number"
          inputMode="numeric"
          className={styles.number}
          min={MIN_RIFF_BPM}
          max={MAX_RIFF_BPM}
          value={draft ?? value}
          onChange={(e) => {
            const raw = e.currentTarget.value;
            setDraft(raw);
            const n = Number(raw);
            if (Number.isInteger(n) && n >= MIN_RIFF_BPM && n <= MAX_RIFF_BPM) onChange(n);
          }}
          onBlur={() => setDraft(null)}
        />
        <button type="button" className={styles.choice} aria-label={`Aumentar ${BPM_STEP} BPM`} onClick={() => nudge(BPM_STEP)}>
          +{BPM_STEP}
        </button>
      </div>
    </div>
  );
}

/** O que está no riff e por que cabe ali. Cada frase sai das notas e dos acordes da tab. */
function Why({ options, riff, steps, title }: { options: RiffOptions; riff: Riff; steps: TabStep[]; title: string }) {
  const { scale, tuning: tuningId } = options;
  const tonic = scaleTonic(options.tonic, scale);
  const { degrees, characteristic } = getScaleType(scale);
  const notes = scaleNotes(tonic, scale);
  const atDegree = (d: string) => noteSymbol(notes[degrees.indexOf(d)]!);

  const last = notes.find((n) => toPitchClass(n) === steps.at(-1)!.midis[0]! % 12)!;

  const chord = (symbol: string): ReactNode => (
    <a key={symbol} href={chordPath(rootSlugForNote(parseChordSymbol(symbol)!.root), '5', tuningId, true)}>
      {symbol}
    </a>
  );
  const [first, ...others] = riff.chords;
  const blueNote = scale === 'blues' ? atDegree('♭5') : null;
  const color = characteristic ? atDegree(characteristic) : null;

  return (
    <ul className={styles.list}>
      <li>
        {chord(first!)} abre cada compasso. É o <a href={url('/conceitos/power-chord/')}>power chord</a> da tônica: só a
        fundamental e a quinta.
      </li>
      {others.length > 0 && (
        <li>
          {others.map((c, i) => [i === 0 ? '' : i === others.length - 1 ? ' e ' : ', ', chord(c)])}
          {others.length > 1 ? ' também entram: as notas deles estão todas na escala.' : ' também entra: as duas notas dele estão na escala.'}
        </li>
      )}
      <li>
        As notas são {join(riff.notes)}, todas de{' '}
        <a href={scalePath(rootSlugForNote(tonic), scale, { tuning: tuningId, keepPadrao: true })}>{title}</a>.
        {blueNote !== null &&
          (riff.notes.includes(blueNote)
            ? ` ${blueNote} é a blue note, a nota que a escala blues tem a mais que a pentatônica menor.`
            : ` A blue note ${blueNote} não coube nesta posição, então ficaram só notas da pentatônica menor.`)}
        {color !== null &&
          (riff.notes.includes(color)
            ? ` ${color} (${characteristic}) é a nota característica da escala.`
            : ` A nota característica, ${color} (${characteristic}), não coube nesta posição.`)}
      </li>
      {riff.src.includes('{pm') && (
        <li>
          Onde está escrito P.M., a tônica sai abafada, com <a href={url('/tecnicas/palm-mute/')}>palm mute</a>. Os power
          chords ficam sem abafar.
        </li>
      )}
      {options.bars === 2 && <li>O compasso 2 repete o começo do compasso 1 e muda o final.</li>}
      <li>
        Termina em {noteSymbol(last)}, uma nota que leva de volta para {noteSymbol(tonic)} quando o riff recomeça.
      </li>
    </ul>
  );
}

/** Gerador de riff: as opções ficam na URL, e a mesma URL dá sempre o mesmo riff. */
export function RiffTool() {
  const { tuning: savedTuning } = useSettings();
  const [initial] = useState(() => readRiffParams(window.location.search, savedTuning));
  const [options, setOptions] = useState<RiffOptions>(initial.options);
  /** Só depois de uma troca: quem chega na página não precisa ouvir o aviso. */
  const [changed, setChanged] = useState(false);
  const [copyStatus, setCopyStatus] = useState<'copied' | 'failed' | null>(null);
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const id = useId();

  useEffect(() => {
    if (initial.canonicalSearch !== null) replaceSearch(initial.canonicalSearch);
    return () => clearTimeout(copyTimer.current);
  }, [initial]);

  function change(patch: Partial<RiffOptions>) {
    const next = { ...options, ...patch };
    setOptions(next);
    setChanged(true);
    setCopyStatus(null);
    replaceSearch(riffSearch(next));
  }

  const riff = useMemo(() => generateRiff(options), [options]);
  const tuning = getTuning(options.tuning)!;
  const title = scaleTitle(options.tonic, options.scale);
  const eighths = riff.subdivision === 2;

  const steps = useMemo(() => tabSteps(parseTab(riff.src, tuning.strings.length), tuning), [riff, tuning]);

  // a tab em texto escreve as notas soltas na grafia da afinação, que pode não ser a da escala
  // (dos acordes, ela só diz as casas)
  const written = new Set<number>(steps.filter((s) => s.midis.length === 1).map((s) => s.midis[0]! % 12));
  const respelled = scaleNotes(scaleTonic(options.tonic, options.scale), options.scale).flatMap((n) => {
    const other = midiToNote(toPitchClass(n), tuning.spelling).note;
    return written.has(toPitchClass(n)) && noteSymbol(other) !== noteSymbol(n) ? [`${notePt(n)} como ${notePt(other)}`] : [];
  });

  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname + riffSearch(options));
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopyStatus(null), COPY_MESSAGE_MS);
  }

  return (
    <div className={styles.tool}>
      <div className={styles.columns}>
        <section className={styles.card} aria-labelledby={`${id}-riff`}>
          <h3 id={`${id}-riff`} className={styles.title}>
            Riff em {title}
          </h3>
          <div className={styles.actions}>
            <button type="button" className={styles.button} onClick={() => change({ seed: nextSeed(options) })}>
              Outro riff
            </button>
            <button type="button" className={styles.button} onClick={() => void copy()}>
              Copiar link
            </button>
            <span role="status" className={styles.copyStatus}>
              {copyStatus === 'copied' && 'Link copiado'}
              {copyStatus === 'failed' && 'Não deu para copiar. Copie o endereço da página.'}
            </span>
          </div>
          <p role="status" data-testid="aviso" className="visually-hidden">
            {changed && `Riff ${options.seed}, em ${title}. Power chords: ${join(riff.chords)}. Notas: ${join(riff.notes)}.`}
          </p>
          {options.tuning !== savedTuning && (
            <div className={styles.notice} data-testid="outra-afinacao">
              <p>
                Este riff usa a afinação {tuning.name}. A dos seus Ajustes é {getTuning(savedTuning)!.name}.
              </p>
              <a href={url(`/afinacoes/${tuning.id}/`)}>Ver a afinação {tuning.name}</a>
            </div>
          )}
          <Tab
            src={riff.src}
            tuning={options.tuning}
            bpm={options.bpm}
            subdivision={riff.subdivision}
            caption={`Riff em ${title}`}
            note="O som mostra as notas e o ritmo."
            loop
            muteRests
          />
          {respelled.length > 0 && (
            <p className={styles.hint} data-testid="outra-grafia">
              A tab em texto escreve {join(respelled)}: é o mesmo som.
            </p>
          )}
        </section>

        <section className={styles.options} aria-label="Opções do riff">
          <div className={styles.field} role="group" aria-labelledby={`${id}-tom`}>
            <span id={`${id}-tom`} className={styles.label}>
              Tom
            </span>
            <div className={styles.roots}>
              {ROOTS.map((r) => {
                // a mesma grafia do título: Mi♭ no frígio é Ré♯
                const n = scaleTonic(r.note, options.scale);
                return (
                  <button
                    key={r.slug}
                    type="button"
                    className={styles.choice}
                    aria-pressed={toPitchClass(r.note) === toPitchClass(options.tonic)}
                    aria-label={`Tônica ${noteSymbol(n)} (${notePt(n)})`}
                    onClick={() => change({ tonic: r.note })}
                  >
                    {noteSymbol(n)}
                  </button>
                );
              })}
            </div>
          </div>
          <div className={styles.field}>
            <label htmlFor={`${id}-escala`} className={styles.label}>
              Escala
            </label>
            <select
              id={`${id}-escala`}
              className={styles.select}
              value={options.scale}
              onChange={(e) => change({ scale: e.currentTarget.value as RiffScale })}
            >
              {RIFF_SCALES.map((s) => (
                <option key={s} value={s}>
                  {getScaleType(s).name}
                </option>
              ))}
            </select>
          </div>
          <TuningSelect value={options.tuning} onChange={(t) => change({ tuning: t })} />
          <Segments
            label="Nível"
            hint={LEVEL_HINTS[options.level]}
            items={RIFF_LEVELS.map((l) => ({ id: l, name: LEVELS[l] }))}
            value={options.level}
            onChange={(level) => change({ level })}
          />
          <Segments
            label="Tamanho"
            items={[{ id: 1, name: '1 compasso' }, { id: 2, name: '2 compassos' }]}
            value={options.bars}
            onChange={(bars) => change({ bars: bars === 1 ? 1 : 2 })}
          />
          <BpmField value={options.bpm} onChange={(bpm) => bpm !== options.bpm && change({ bpm })} />
        </section>
      </div>

      <div className={styles.columns}>
        <section className={styles.text} aria-labelledby={`${id}-porque`}>
          <h3 id={`${id}-porque`} className={styles.heading}>
            Por que funciona
          </h3>
          <Why options={options} riff={riff} steps={steps} title={title} />
        </section>
        <section className={styles.text} aria-labelledby={`${id}-treinar`}>
          <h3 id={`${id}-treinar`} className={styles.heading}>
            Como treinar
          </h3>
          <ol className={styles.list}>
            <li>Baixe o BPM até conseguir tocar sem errar.</li>
            {riff.src.split(' ').includes('r') && <li>Na coluna vazia, encoste a mão nas cordas para calar o som.</li>}
            <li>Use "Repetir" e toque junto. Saiu limpo 3 vezes seguidas? Suba {BPM_STEP} BPM. Errou? Volte um passo.</li>
            <li>
              Depois toque só com o clique, {eighths ? 'duas' : 'quatro'} colunas da tab por tempo:{' '}
              <a href={url(`/metronomo/${toSearch({ ...DEFAULT_PARAMS, bpm: options.bpm, subdivision: riff.subdivision })}`)}>
                abrir o metrônomo a {options.bpm} BPM
              </a>
              .
            </li>
          </ol>
        </section>
      </div>
    </div>
  );
}
