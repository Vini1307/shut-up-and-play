import { useStore } from '@nanostores/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { playStrum, preloadAudio, preloadSamples } from '../../audio/engine';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { strumSchedule, voicingMidis, type StrumDirection } from '../../audio/schedule';
import { $settings, type Settings } from '../../stores/settings';
import {
  CHORD_QUALITIES,
  chordNamePt,
  chordNotes,
  chordSymbol,
  fingerInstructions,
  generateVoicings,
  noteSymbol,
  toPitchClass,
  type ChordQualityId,
  type SpelledNote,
  type Tuning,
  type Voicing,
} from '../../theory';
import { Fretboard, type FretboardMarker } from '../fretboard/Fretboard';
import styles from './ChordCard.module.css';

export interface ChordCardProps {
  root: SpelledNote;
  quality: ChordQualityId;
  tuning: Tuning;
  voicingIndex?: number;
}

const VIBRATE_MS = 300;
const DIAGRAM_FRETS = 4;

function markerLabel(
  v: Voicing,
  s: number,
  midi: number,
  mode: Settings['labelMode'],
  notes: SpelledNote[],
): string | undefined {
  if (mode === 'dedos') {
    const f = v.fingers[s];
    return f ? String(f) : undefined; // solta (0) fica só o anel
  }
  if (mode === 'graus') return v.degrees[s] ?? undefined;
  const pc = midi % 12;
  const note = notes.find((n) => toPitchClass(n) === pc);
  return note ? noteSymbol(note) : undefined;
}

/** "Diagrama de Am: corda 6 não tocar, corda 5 solta, corda 4 casa 2 com o dedo 2, …" */
function describe(symbol: string, v: Voicing, n: number): string {
  const parts = v.frets.map((fret, s) => {
    const name = `corda ${n - s}`;
    if (fret === null) return `${name} não tocar`;
    if (fret === 0) return `${name} solta`;
    const finger = v.fingers[s];
    return finger ? `${name} casa ${fret} com o dedo ${finger}` : `${name} casa ${fret}`;
  });
  const barre = v.barre ? `; pestana na casa ${v.barre.fret}` : '';
  return `Diagrama de ${symbol}: ${parts.join(', ')}${barre}`;
}

export function ChordCard({ root, quality, tuning, voicingIndex = 0 }: ChordCardProps) {
  const { leftHanded, labelMode } = useStore($settings);
  const voicings = useMemo(() => generateVoicings(root, quality, tuning), [root, quality, tuning]);
  const notes = useMemo(() => chordNotes(root, quality), [root, quality]);
  const symbol = chordSymbol(root, quality);
  const formula = CHORD_QUALITIES.find((q) => q.id === quality)?.formula ?? [];

  const count = voicings.length;
  // a digitação escolhida volta para a prop quando o acorde, a afinação ou a prop mudam:
  // estado derivado, ajustado durante a renderização (sem useEffect)
  const resetKey = `${root.letter}|${root.alt}|${quality}|${tuning.id}|${voicingIndex}`;
  const [pick, setPick] = useState({ key: resetKey, i: Math.max(0, voicingIndex) });
  if (pick.key !== resetKey) setPick({ key: resetKey, i: Math.max(0, voicingIndex) });
  const chosen = pick.key === resetKey ? pick.i : Math.max(0, voicingIndex);
  const setIndex = (i: number) => setPick({ key: resetKey, i });
  // se o acorde ou a afinação mudarem e houver menos digitações, fica na última
  const index = Math.min(chosen, Math.max(0, count - 1));
  const stepsId = useId();
  const [vibrating, setVibrating] = useState<number[]>([]);
  const [audioFailed, setAudioFailed] = useState(false);
  const [iosNotice, setIosNotice] = useState(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const mounted = useRef(true);

  // só no cliente: o servidor não sabe se é iPhone
  useEffect(() => setIosNotice(shouldShowIosNotice()), []);
  // baixa o Tone.js com o navegador ocioso, para o primeiro toque já começar o áudio no gesto
  useEffect(() => {
    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(() => void preloadAudio(), { timeout: 3000 });
      return () => window.cancelIdleCallback(id);
    }
    const t = setTimeout(() => void preloadAudio(), 1500);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    mounted.current = true;
    const pending = timers.current;
    return () => {
      mounted.current = false;
      pending.forEach(clearTimeout);
      pending.clear();
    };
  }, []);

  const v = voicings[index];

  async function play(dir: StrumDirection) {
    if (!v) return;
    const events = strumSchedule(voicingMidis(v, tuning), dir);
    const result = await playStrum(events, {
      onNote: (s) => {
        if (!mounted.current) return;
        setVibrating((cur) => (cur.includes(s) ? cur : [...cur, s]));
        const t = setTimeout(() => {
          timers.current.delete(t);
          if (mounted.current) setVibrating((cur) => cur.filter((x) => x !== s));
        }, VIBRATE_MS);
        timers.current.add(t);
      },
    });
    if (mounted.current) setAudioFailed(!result.ok);
  }

  const header = (
    <header className={styles.header}>
      <h2 className={styles.symbol}>{symbol}</h2>
      <p className={styles.name}>{chordNamePt(root, quality)}</p>
    </header>
  );

  const facts = (
    <dl className={styles.facts}>
      <div>
        <dt>Notas</dt>
        <dd className={styles.mono}>{notes.map(noteSymbol).join(' ')}</dd>
      </div>
      <div>
        <dt>Fórmula</dt>
        <dd className={styles.mono}>{formula.join(' ')}</dd>
      </div>
    </dl>
  );

  if (!v) {
    return (
      <article className={styles.card}>
        {header}
        <div className={styles.info}>
          {facts}
          <p className={styles.empty}>
            Não há digitação deste acorde nesta afinação dentro das primeiras casas. Tente outra
            afinação.
          </p>
        </div>
      </article>
    );
  }

  const n = tuning.strings.length;
  const midis = voicingMidis(v, tuning);
  const markers: FretboardMarker[] = v.frets.flatMap((fret, s) => {
    const midi = midis[s];
    if (fret === null || midi == null) return [];
    const label = markerLabel(v, s, midi, labelMode, notes);
    return [{ string: s, fret, isRoot: v.degrees[s] === '1', ...(label ? { label } : {}) }];
  });
  const muted = v.frets.flatMap((f, s) => (f === null ? [s] : []));
  const highest = Math.max(0, ...v.frets.map((f) => f ?? 0));
  const from = v.baseFret;
  const to = Math.max(from + DIAGRAM_FRETS - 1, highest);
  const go = (d: number) => setIndex((index + d + count) % count);

  return (
    <article className={styles.card}>
      {header}

      <div className={styles.diagramCol}>
        <div className={styles.diagram}>
          <Fretboard
            tuning={tuning}
            orientation="vertical"
            frets={{ from, to }}
            markers={markers}
            muted={muted}
            {...(v.barre ? { barre: v.barre } : {})}
            leftHanded={leftHanded}
            vibrating={vibrating}
            ariaLabel={describe(symbol, v, n)}
          />
        </div>

        {count > 1 && (
          <div className={styles.nav}>
            <button type="button" className={styles.iconButton} onClick={() => go(-1)} aria-label="Digitação anterior">
              <span aria-hidden="true">‹</span>
            </button>
            <p className={styles.counter} aria-live="polite">
              Digitação {index + 1} de {count}
            </p>
            <button type="button" className={styles.iconButton} onClick={() => go(1)} aria-label="Próxima digitação">
              <span aria-hidden="true">›</span>
            </button>
          </div>
        )}
      </div>

      <div className={styles.info}>
        {facts}

        <div
          className={styles.play}
          onPointerDown={() => void preloadSamples()}
          onFocus={() => void preloadSamples()}
        >
          <button type="button" className={styles.playButton} onClick={() => void play('down')}>
            ▼ Tocar para baixo
          </button>
          <button type="button" className={styles.playButton} onClick={() => void play('up')}>
            ▲ Tocar para cima
          </button>
        </div>

        <div role="status" className={styles.status}>
          {audioFailed && 'Não foi possível carregar o áudio. O diagrama continua funcionando.'}
        </div>

        {iosNotice && (
          <div className={styles.notice}>
            <p>No iPhone, desligue o modo silencioso para ouvir.</p>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => {
                dismissIosNotice();
                setIosNotice(false);
              }}
            >
              Entendi
            </button>
          </div>
        )}

        <section className={styles.steps} aria-labelledby={stepsId}>
          <h3 id={stepsId} className={styles.stepsTitle}>
            Como montar
          </h3>
          <ol>
            {fingerInstructions(v, tuning).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ol>
        </section>
      </div>
    </article>
  );
}
