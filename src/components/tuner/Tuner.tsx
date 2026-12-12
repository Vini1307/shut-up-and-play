import { useStore } from '@nanostores/react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { playStrum, preloadSamples } from '../../audio/engine';
import { TUNER_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { useIdleAudioPreload } from '../../audio/useIdleAudioPreload';
import { dismissIosNotice, shouldShowIosNotice } from '../../audio/iosNotice';
import { $settings } from '../../stores/settings';
import {
  A4_OPTIONS,
  freqToNote,
  getTuning,
  midiToNote,
  nearestString,
  notePt,
  noteSymbol,
  tuneStatus,
  type A4,
  type Tuning,
  type TuneStatus,
} from '../../theory';
import { TuningSelect } from '../chord/TuningSelect';
import { updateSettings } from '../settings/actions';
import { useMicPitch, type MicState } from './useMicPitch';
import styles from './Tuner.module.css';

type Mode = 'cordas' | 'cromatico';

const MIC_MESSAGES: Partial<Record<MicState, string>> = {
  negado:
    'O navegador bloqueou o microfone. Libere o acesso nas configurações do site (ícone ao lado do endereço) e tente de novo.',
  'sem-microfone': 'Não encontramos um microfone. Conecte um e tente de novo.',
  inseguro: 'O microfone só funciona em páginas seguras (https).',
  'sem-suporte':
    'Este navegador não dá acesso ao microfone. Tente o Chrome, o Safari ou o Firefox atualizados.',
  erro: 'Não foi possível usar o microfone.',
};

const STATUS_TEXT: Record<TuneStatus, string> = {
  afinado: 'Afinado',
  baixo: 'Baixo: aperte a tarraxa devagar',
  alto: 'Alto: afrouxe um pouco',
};

/** Quanto o veredito precisa ficar estável antes de o leitor de tela anunciá-lo. */
const ANNOUNCE_AFTER_MS = 500;

const FALLBACK_TUNING = getTuning('padrao') as Tuning;
const clamp = (x: number) => Math.max(-50, Math.min(50, x));

interface Reading {
  symbol: string;
  namePt: string;
  stringNumber: number | null;
  cents: number;
  freq: number;
}

function readPitch(freq: number, mode: Mode, tuning: Tuning, a4: A4): Reading {
  if (mode === 'cordas') {
    const n = nearestString(freq, tuning.strings, a4);
    const { note } = midiToNote(n.midi, tuning.spelling);
    return { symbol: noteSymbol(note), namePt: notePt(note), stringNumber: n.stringNumber, cents: n.cents, freq };
  }
  const n = freqToNote(freq, a4);
  const { note } = midiToNote(n.midi, tuning.spelling);
  return { symbol: noteSymbol(note), namePt: notePt(note), stringNumber: null, cents: n.cents, freq };
}

export function Tuner() {
  const { tuning: tuningId, a4 } = useStore($settings);
  const tuning = getTuning(tuningId) ?? FALLBACK_TUNING;
  const { state, freq, start, stop } = useMicPitch();
  const [mode, setMode] = useState<Mode>('cordas');
  const [audioFailed, setAudioFailed] = useState(false);
  const [iosNotice, setIosNotice] = useState(false);
  const a4Id = useId();
  const mounted = useRef(true);
  useIdleAudioPreload();

  // só no cliente: o servidor não sabe se é iPhone
  useEffect(() => setIosNotice(shouldShowIosNotice()), []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const reading = useMemo(
    () => (freq === null ? null : readPitch(freq, mode, tuning, a4)),
    [freq, mode, tuning, a4],
  );
  const cents = reading ? clamp(reading.cents) : 0;
  const status = reading ? tuneStatus(reading.cents) : null;
  const [announced, setAnnounced] = useState<TuneStatus | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setAnnounced(status), ANNOUNCE_AFTER_MS);
    return () => clearTimeout(t);
  }, [status]);
  const listening = state === 'ouvindo';
  const errorMessage = MIC_MESSAGES[state];

  async function listen(midi: number, stringIndex: number) {
    const result = await playStrum([{ midi, stringIndex, offsetMs: 0 }], { a4 });
    if (mounted.current) setAudioFailed(!result.ok);
  }

  const strings = tuning.strings
    .map((midi, stringIndex) => ({ midi, stringIndex, number: tuning.strings.length - stringIndex }))
    .reverse();

  return (
    <section className={styles.tuner} aria-label="Afinador">
      <div className={styles.settings}>
        <TuningSelect />
        <div className={styles.field}>
          <label htmlFor={a4Id} className={styles.label}>
            Lá de referência
          </label>
          <select
            id={a4Id}
            className={styles.select}
            value={a4}
            onChange={(e) => updateSettings({ a4: Number(e.currentTarget.value) as A4 })}
          >
            {A4_OPTIONS.map((hz) => (
              <option key={hz} value={hz}>
                {hz} Hz
              </option>
            ))}
          </select>
        </div>
      </div>

      <div role="tablist" aria-label="Modo do afinador" className={styles.tabs}>
        {(
          [
            ['cordas', 'Cordas'],
            ['cromatico', 'Cromático'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={mode === id}
            className={styles.tab}
            onClick={() => setMode(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <div className={styles.reading}>
        {reading ? (
          <>
            <p className={styles.note} data-testid="tuner-note">
              <span className={styles.symbol}>{reading.symbol}</span>
              <span className={styles.notePt}>{reading.namePt}</span>
            </p>
            {reading.stringNumber !== null && (
              <p className={styles.stringNumber}>{`Corda ${reading.stringNumber}`}</p>
            )}
            <p className={styles.hz}>{`${reading.freq.toFixed(1)} Hz`}</p>
          </>
        ) : (
          <p className={styles.idle}>Toque uma corda</p>
        )}

        <div
          role="meter"
          aria-label="Desvio em cents"
          aria-valuemin={-50}
          aria-valuemax={50}
          aria-valuenow={Math.round(cents) || 0}
          className={[styles.meter, status ? styles[status] : undefined].filter(Boolean).join(' ')}
        >
          <svg viewBox="-110 0 220 44" aria-hidden="true" focusable="false">
            <line x1="-100" x2="100" y1="30" y2="30" className={styles.track} />
            {[-50, -25, 0, 25, 50].map((t) => (
              <line key={t} x1={t * 2} x2={t * 2} y1={t === 0 ? 14 : 22} y2="38" className={styles.tick} />
            ))}
            <g className={styles.pointer} style={{ transform: `translateX(${cents * 2}px)` }}>
              <path d="M0 40 L-7 24 L-3 4 L3 4 L7 24 Z" />
            </g>
          </svg>
        </div>

        {/* O texto visual muda na hora; o leitor de tela só ouve o veredito depois de estável. */}
        <p className={styles.verdict} aria-hidden="true">
          {status ? STATUS_TEXT[status] : ''}
        </p>
        <p className="visually-hidden" role="status" data-testid="tuner-verdict-live">
          {announced ? STATUS_TEXT[announced] : ''}
        </p>
      </div>

      <div className={styles.mic}>
        <button
          type="button"
          className={listening ? styles.secondary : styles.primary}
          disabled={state === 'pedindo'}
          onClick={() => void (listening ? stop() : start())}
        >
          {listening ? 'Parar' : errorMessage ? 'Tentar de novo' : 'Ativar microfone'}
        </button>
        <p className={styles.privacy}>O som do microfone é analisado no seu aparelho e não sai dele.</p>
        {errorMessage && (
          <p role="alert" className={styles.notice}>
            {errorMessage}
          </p>
        )}
      </div>

      <section className={styles.ear} aria-labelledby={`${a4Id}-ear`}>
        <h2 id={`${a4Id}-ear`} className={styles.earTitle}>
          Afinar de ouvido
        </h2>
        <div
          className={styles.strings}
          onPointerDown={() => void preloadSamples()}
          onFocus={() => void preloadSamples()}
        >
          {strings.map((s) => {
            const { note } = midiToNote(s.midi, tuning.spelling);
            return (
              <button
                key={s.stringIndex}
                type="button"
                className={styles.stringButton}
                onClick={() => void listen(s.midi, s.stringIndex)}
              >
                {`Ouvir corda ${s.number} (${notePt(note)})`}
              </button>
            );
          })}
        </div>
        <div role="status" className={styles.notice} hidden={!audioFailed}>
          {audioFailed && TUNER_AUDIO_FAILED_MESSAGE}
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
      </section>
    </section>
  );
}
