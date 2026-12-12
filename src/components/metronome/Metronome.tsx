import { useEffect, useId, useRef, useState } from 'react';
import { preloadAudio } from '../../audio/engine';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { createMetronomeEngine, type MetronomeEngine } from '../../audio/metronome/engine';
import { DEFAULT_PARAMS, parseParams, toSearch, type MetronomeParams } from '../../audio/metronome/params';
import {
  METERS,
  beatsPerBar,
  defaultAccents,
  tapTempo,
  tempoName,
  type Accent,
  type Meter,
  type Subdivision,
} from '../../audio/metronome/pattern';
import { keepScreenOn } from '../../lib/wakeLock';
import styles from './Metronome.module.css';

const BPM_MIN = 30;
const BPM_MAX = 250;
const NEXT_ACCENT: Record<Accent, Accent> = { a: 'n', n: 'm', m: 'a' };
const ACCENT_NAME: Record<Accent, string> = { a: 'acento', n: 'normal', m: 'mudo' };
const SUBDIVISIONS: { value: Subdivision; glyph: string; label: string }[] = [
  { value: 1, glyph: '♩', label: 'Semínimas' },
  { value: 2, glyph: '♫', label: 'Colcheias' },
  { value: 3, glyph: '3', label: 'Tercinas' },
  { value: 4, glyph: '♬', label: 'Semicolcheias' },
];
const EIGHTH_NOTE = 'Nos compassos em 8 a colcheia já é a subdivisão';
const SWING_NEEDS_EIGHTHS = 'O swing mexe nas colcheias: escolha colcheias ou semicolcheias';
const AUDIO_ERROR = 'Não foi possível iniciar o som do metrônomo.';
/** Quantos toques do Tap valem para a média (os mais antigos saem). */
const TAP_KEEP = 8;

const clampBpm = (n: number) => Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(n)));

function swingLabel(swing: number): string {
  if (swing === 50) return 'Reto';
  if (swing === 67) return 'Shuffle';
  return `${swing}%`;
}

function isTyping(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest('input, select, textarea, [contenteditable]') !== null;
}

export function Metronome() {
  const [params, setParams] = useState<MetronomeParams>(() => ({
    ...DEFAULT_PARAMS,
    accents: [...DEFAULT_PARAMS.accents],
  }));
  const [playing, setPlaying] = useState(false);
  const [activeBeat, setActiveBeat] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const engineRef = useRef<MetronomeEngine | null>(null);
  const wakeRef = useRef<{ release(): void } | null>(null);
  const paramsRef = useRef(params);
  const playingRef = useRef(false);
  const taps = useRef<number[]>([]);
  const mounted = useRef(true);
  const noteId = useId();
  useIdleAudioPreload();

  function engine(): MetronomeEngine {
    engineRef.current ??= createMetronomeEngine();
    return engineRef.current;
  }

  function commit(next: MetronomeParams) {
    paramsRef.current = next;
    setParams(next);
    history.replaceState(history.state, '', `${location.pathname}${toSearch(next)}${location.hash}`);
    if (playingRef.current) engine().update(next);
  }

  // Estado inicial a partir da URL (só no cliente) e, se a URL estava fora do padrão, forma canônica.
  useEffect(() => {
    mounted.current = true;
    const { params: initial, canonicalSearch } = parseParams(location.search);
    paramsRef.current = initial;
    setParams(initial);
    if (canonicalSearch !== null) {
      history.replaceState(history.state, '', `${location.pathname}${canonicalSearch}${location.hash}`);
    }
    const off = engine().onBeat((b) => {
      if (playingRef.current) setActiveBeat(b);
    });
    return () => {
      mounted.current = false;
      off();
      playingRef.current = false;
      engineRef.current?.stop();
      wakeRef.current?.release();
      wakeRef.current = null;
    };
  }, []);

  function halt() {
    playingRef.current = false;
    engine().stop();
    wakeRef.current?.release();
    wakeRef.current = null;
    setPlaying(false);
    setActiveBeat(null);
  }

  async function play() {
    setError(false);
    // Marca como tocando antes de esperar o áudio: um segundo toque durante o arranque vira "parar".
    playingRef.current = true;
    setPlaying(true);
    const result = await engine().start(paramsRef.current);
    if (!mounted.current || !playingRef.current) return;
    if (!result.ok) {
      halt();
      setError(true);
      return;
    }
    wakeRef.current ??= keepScreenOn();
  }

  function toggle() {
    if (playingRef.current) halt();
    else void play();
  }

  function setBpm(bpm: number) {
    commit({ ...paramsRef.current, bpm: clampBpm(bpm) });
  }

  function nudge(delta: number) {
    setBpm(paramsRef.current.bpm + delta);
  }

  function tap() {
    const now = performance.now();
    taps.current = [...taps.current, now].slice(-TAP_KEEP);
    const bpm = tapTempo(taps.current);
    if (bpm !== null) setBpm(bpm);
  }

  function setMeter(meter: Meter) {
    commit({ ...paramsRef.current, meter, accents: defaultAccents(meter) });
  }

  function cycleAccent(i: number) {
    const accents = paramsRef.current.accents.map((a, j): Accent => (j === i ? NEXT_ACCENT[a] : a));
    commit({ ...paramsRef.current, accents });
  }

  // Atalhos globais; os handlers leem refs para nunca usar um estado velho.
  const shortcuts = useRef({ toggle, nudge, tap });
  shortcuts.current = { toggle, nudge, tap };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      const s = shortcuts.current;
      // num botão, o Espaço já aciona o próprio botão (o atalho global tocaria em dobro); o T não
      const onButton = e.target instanceof Element && e.target.closest('button') !== null;
      if (e.key === ' ') {
        if (onButton) return;
        e.preventDefault();
        s.toggle();
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        s.nudge((e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 10 : 1));
      } else if (e.key === 't' || e.key === 'T') {
        s.tap();
      }
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  const { bpm, meter, subdivision, swing, accents } = params;
  const eighths = meter.endsWith('/8');
  const swingOn = !eighths && (subdivision === 2 || subdivision === 4);
  const note = eighths ? EIGHTH_NOTE : null;
  const swingNote = eighths ? null : swingOn ? null : SWING_NEEDS_EIGHTHS;

  return (
    <section className={styles.metronome} aria-label="Metrônomo">
      <div className={styles.tempo}>
        <div className={styles.bpmRow}>
          <span className={styles.bpm} data-testid="bpm">
            {bpm}
          </span>
          <span className={styles.bpmUnit}>BPM</span>
          <span className={styles.tempoName}>{tempoName(bpm)}</span>
        </div>
        <div className={styles.nudges}>
          {[-10, -1, 1, 10].map((d) => (
            <button key={d} type="button" className={styles.secondary} onClick={() => nudge(d)}>
              {d > 0 ? `+${d}` : `−${Math.abs(d)}`}
            </button>
          ))}
          <button type="button" className={styles.secondary} onClick={tap}>
            Tap
          </button>
        </div>
        <input
          type="range"
          className={styles.range}
          aria-label="BPM"
          min={BPM_MIN}
          max={BPM_MAX}
          step={1}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
        />
      </div>

      <div className={styles.beats} role="group" aria-label="Tempos do compasso">
        {accents.slice(0, beatsPerBar(meter)).map((a, i) => (
          <button
            key={i}
            type="button"
            className={styles.beat}
            data-accent={a}
            data-active={playing && activeBeat === i ? 'true' : undefined}
            aria-label={`Tempo ${i + 1}: ${ACCENT_NAME[a]}`}
            onClick={() => cycleAccent(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div className={styles.settings}>
        <div className={styles.field}>
          <label htmlFor={`${noteId}-meter`} className={styles.label}>
            Compasso
          </label>
          <select
            id={`${noteId}-meter`}
            className={styles.select}
            value={meter}
            onChange={(e) => setMeter(e.target.value as Meter)}
          >
            {METERS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field} role="group" aria-label="Subdivisão" aria-describedby={note ? noteId : undefined}>
          <span className={styles.label}>Subdivisão</span>
          <div className={styles.segments}>
            {SUBDIVISIONS.map((s) => (
              <button
                key={s.value}
                type="button"
                className={styles.segment}
                aria-label={s.label}
                aria-pressed={!eighths && subdivision === s.value}
                disabled={eighths}
                onClick={() => commit({ ...paramsRef.current, subdivision: s.value })}
              >
                {s.glyph}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.field}>
          <label htmlFor={`${noteId}-swing`} className={styles.label}>
            Swing: {swingLabel(swing)}
          </label>
          <input
            id={`${noteId}-swing`}
            type="range"
            className={styles.range}
            min={50}
            max={75}
            step={1}
            value={swing}
            disabled={!swingOn}
            aria-describedby={note ? noteId : undefined}
            onChange={(e) => commit({ ...paramsRef.current, swing: Number(e.target.value) })}
          />
          {swingNote && <p className={styles.hint}>{swingNote}</p>}
        </div>
      </div>
      {note && (
        <p id={noteId} className={styles.hint}>
          {note}
        </p>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onPointerDown={() => void preloadAudio()}
          onClick={toggle}
        >
          {playing ? 'Parar' : 'Tocar'}
        </button>
        <p className={styles.shortcuts}>
          Atalhos: Espaço toca e para · ↑ ↓ mudam o BPM (Shift = 10) · T marca o tempo
        </p>
      </div>
      <p className={styles.error} role="alert">
        {error ? AUDIO_ERROR : ''}
      </p>
    </section>
  );
}
