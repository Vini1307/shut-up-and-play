import { useStore } from '@nanostores/react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { batidaSchedule, parseStrumPattern, type StrumSymbol } from '../../audio/batida';
import { preloadSamples, startBatida, stopBatida } from '../../audio/engine';
import { BATIDA_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { $settings } from '../../stores/settings';
import type { TuningId } from '../../theory';
import styles from './Batida.module.css';

export interface BatidaProps {
  /** Padrão como no YAML da música (`D D U U D U`); o esquema já garante que é válido. */
  pattern: string;
  bpm?: number;
  chord?: string;
  /** Afinação da música; sem ela, a das configurações. */
  tuningId?: TuningId;
}

const BPM_MIN = 40;
const BPM_MAX = 240;

const ARROWS: Record<StrumSymbol, { glyph: string; label: string }> = {
  D: { glyph: '↓', label: 'para baixo' },
  U: { glyph: '↑', label: 'para cima' },
  x: { glyph: '×', label: 'abafado' },
  '.': { glyph: '·', label: 'pausa' },
};

export function Batida({ pattern, bpm: initialBpm = 70, chord = 'Em', tuningId: songTuning }: BatidaProps) {
  const { tuning: settingsTuning } = useStore($settings);
  const tuningId = songTuning ?? settingsTuning;
  const symbols = useMemo(() => parseStrumPattern(pattern), [pattern]);
  const [bpm, setBpm] = useState(initialBpm);
  const [bpmDraft, setBpmDraft] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const playingRef = useRef(false);

  function stop() {
    playingRef.current = false;
    setPlaying(false);
    setCurrent(null);
    stopBatida();
  }

  // Tocando, mudar andamento, acorde ou afinação chama startBatida de novo: o motor
  // substitui o ciclo, sem parar antes.
  useEffect(() => {
    if (!playing || !symbols) return;
    void startBatida(batidaSchedule(symbols, { bpm }), {
      chord,
      tuningId,
      onSlot: (i) => {
        if (playingRef.current) setCurrent(i);
      },
    }).then((r) => {
      if (!r.ok && playingRef.current) {
        stop();
        setAudioFailed(true);
      }
    });
  }, [playing, symbols, bpm, chord, tuningId]);

  // sair da página (fechar, trocar de rota) ou desmontar para o som
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    document.addEventListener('astro:before-swap', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('astro:before-swap', stop);
      playingRef.current = false;
      stopBatida();
    };
  }, []);

  if (!symbols) return null;

  // o padrão ímpar ganha uma pausa no fim, como no motor
  const slots = batidaSchedule(symbols, { bpm }).slots;

  function togglePlay() {
    if (playing) {
      stop();
      return;
    }
    playingRef.current = true;
    setAudioFailed(false);
    setPlaying(true);
  }

  return (
    <div className={styles.batida}>
      <ol className={styles.slots} aria-label="Batida">
        {slots.map((s, i) => {
          const { glyph, label } = ARROWS[s.symbol];
          return (
            <li
              key={i}
              className={current === i ? `${styles.slot} ${styles.current}` : styles.slot}
              data-current={current === i}
            >
              <span role="img" aria-label={label} className={styles.arrow}>
                {glyph}
              </span>
              <span className={styles.count} data-role="count" aria-hidden="true">
                {s.onBeat ? (s.beat % 4) + 1 : 'e'}
              </span>
            </li>
          );
        })}
      </ol>

      <div className={styles.transport}>
        <button
          type="button"
          className={styles.play}
          aria-pressed={playing}
          onClick={togglePlay}
          onPointerDown={() => void preloadSamples()}
        >
          <span aria-hidden="true">{playing ? '■ ' : '▶ '}</span>
          Tocar com o metrônomo
        </button>
        <label className={styles.tempo}>
          <input
            type="number"
            className={styles.number}
            aria-label="BPM"
            min={BPM_MIN}
            max={BPM_MAX}
            value={bpmDraft ?? bpm}
            onChange={(e) => {
              const raw = e.currentTarget.value;
              setBpmDraft(raw);
              const n = Number(raw);
              if (raw !== '' && Number.isInteger(n) && n >= BPM_MIN && n <= BPM_MAX) setBpm(n);
            }}
            onBlur={() => setBpmDraft(null)}
          />
          <span className={styles.unit} aria-hidden="true">
            BPM
          </span>
        </label>
      </div>
      <div role="status" className={styles.status}>
        {audioFailed && BATIDA_AUDIO_FAILED_MESSAGE}
      </div>
    </div>
  );
}
