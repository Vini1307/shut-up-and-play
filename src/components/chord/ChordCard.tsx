import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { playStrum, preloadSamples } from '../../audio/engine';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { strumSchedule, voicingMidis, type StrumDirection } from '../../audio/schedule';
import {
  getQuality,
  chordNamePt,
  chordNotes,
  chordSymbol,
  fingerInstructions,
  generateVoicings,
  noteSymbol,
  type ChordQualityId,
  type SpelledNote,
  type Tuning,
} from '../../theory';
import { $plucked } from '../../stores/plucked';
import { useSettings } from '../settings/useSettings';
import { Fretboard } from '../fretboard/Fretboard';
import { voicingDiagram } from './diagram';
import styles from './ChordCard.module.css';

export interface ChordCardProps {
  root: SpelledNote;
  quality: ChordQualityId;
  tuning: Tuning;
  voicingIndex?: number;
  /** Chamado no toque, antes do som: a home cala o riff do dia. Abortar o sinal devolvido cala o acorde. */
  onPlay?: () => AbortSignal;
}

const VIBRATE_MS = 300;

export function ChordCard({ root, quality, tuning, voicingIndex = 0, onPlay }: ChordCardProps) {
  const { leftHanded, labelMode } = useSettings();
  const voicings = useMemo(() => generateVoicings(root, quality, tuning), [root, quality, tuning]);
  const notes = useMemo(() => chordNotes(root, quality), [root, quality]);
  const symbol = chordSymbol(root, quality);
  const formula = getQuality(quality).formula;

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
  useIdleAudioPreload();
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
    const signal = onPlay?.();
    const events = strumSchedule(voicingMidis(v, tuning), dir);
    const result = await playStrum(events, {
      ...(signal && { signal }),
      onNote: (s) => {
        if (!mounted.current) return;
        $plucked.set({ string: s });
        setVibrating((cur) => (cur.includes(s) ? cur : [...cur, s]));
        const t = setTimeout(() => {
          timers.current.delete(t);
          if (mounted.current) setVibrating((cur) => cur.filter((x) => x !== s));
        }, VIBRATE_MS);
        timers.current.add(t);
      },
    });
    // o pedido que já foi calado não fala pelo que está tocando
    if (mounted.current && !signal?.aborted) setAudioFailed(!result.ok);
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

  const diagram = voicingDiagram(symbol, v, tuning, labelMode, notes);
  const go = (d: number) => setIndex((index + d + count) % count);

  return (
    <article className={styles.card}>
      {header}

      <div className={styles.diagramCol}>
        <div className={styles.diagram}>
          <Fretboard
            tuning={tuning}
            orientation="vertical"
            {...diagram}
            leftHanded={leftHanded}
            vibrating={vibrating}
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
          {audioFailed && AUDIO_FAILED_MESSAGE}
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
