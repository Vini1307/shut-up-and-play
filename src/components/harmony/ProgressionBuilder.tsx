import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { preloadSamples, startLoop, stopLoop } from '../../audio/engine';
import { progressionSchedule } from '../../audio/loop';
import { LOOP_AUDIO_FAILED_MESSAGE } from '../../audio/messages';
import { strumSchedule, voicingMidis, type StrumEvent } from '../../audio/schedule';
import {
  MAX_BARS,
  presetToState,
  type Bar,
  type ProgressionPreset,
  type ProgressionState,
} from '../../lib/progressionState';
import {
  chordNotes,
  chordSymbol,
  degreeToChord,
  formatDegree,
  generateVoicings,
  getTuning,
  preferredTonic,
  toPitchClass,
  type ChordQualityId,
  type Mode,
  type PitchClass,
  type SpelledNote,
  type Tuning,
  type Voicing,
} from '../../theory';
import { useSettings } from '../settings/useSettings';
import { noVoicingMessage, voicingDiagram } from '../chord/diagram';
import { TuningSelect } from '../chord/TuningSelect';
import { Fretboard } from '../fretboard/Fretboard';
import { HarmonicField } from './HarmonicField';
import styles from './ProgressionBuilder.module.css';

export interface ProgressionBuilderProps {
  state: ProgressionState;
  kind: 'triades' | 'tetrades';
  presets: ProgressionPreset[];
  onChange: (next: ProgressionState) => void;
  /** O Modo Maestro está em uso: o loop para. */
  maestroOn: boolean;
  /** Chamado ao clicar em Tocar, antes de o loop começar. */
  onPlay: () => void;
}

/** Acordes emprestados mais comuns, fora do campo do modo. */
const OUTSIDE: Record<Mode, string[]> = {
  maior: ['iv', 'bVII', 'bVI', 'bIII'],
  menor: ['V', 'V7', 'IV'],
};

const BPM_MIN = 40;
const BPM_MAX = 200;

/** Compasso e metade em edição: o próximo clique na paleta troca esse grau. */
interface Selection {
  index: number;
  half: 0 | 1;
}

export interface ResolvedChord {
  symbol: string;
  root: SpelledNote;
  quality: ChordQualityId;
}

export function resolveChord(token: string, tonic: SpelledNote, mode: Mode): ResolvedChord | null {
  const c = degreeToChord(token, tonic, mode);
  return c ? { ...c, symbol: chordSymbol(c.root, c.quality) } : null;
}

/** 1ª digitação do acorde na afinação dada; a mesma no montador e no Modo Maestro. */
export function firstVoicing(c: ResolvedChord, tuning: Tuning): Voicing | undefined {
  return generateVoicings(c.root, c.quality, tuning, { limit: 1 })[0];
}

export function ProgressionBuilder({ state, kind, presets, onChange, maestroOn, onPlay }: ProgressionBuilderProps) {
  const { tonic, mode, bars, bpm } = state;
  const { tuning: tuningId, leftHanded, labelMode } = useSettings();
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;

  const [selection, setSelection] = useState<Selection | null>(null);
  const [playing, setPlaying] = useState(false);
  const [current, setCurrent] = useState<number | null>(null);
  const [audioFailed, setAudioFailed] = useState(false);
  const [bpmDraft, setBpmDraft] = useState<string | null>(null);
  // valor do controle deslizante durante o arrasto: só vira andamento ao soltar
  const [rangeDraft, setRangeDraft] = useState<number | null>(null);
  const playingRef = useRef(false);
  const presetId = useId();
  const tempoId = useId();

  // a seleção pode ficar órfã quando a progressão muda por fora (preset, URL)
  const bar = selection ? bars[selection.index] : undefined;
  const sel: Selection | null =
    selection && bar ? { index: selection.index, half: bar.length === 2 ? selection.half : 0 } : null;

  const full = bars.length >= MAX_BARS;
  const verb = sel ? 'Trocar por' : 'Adicionar';

  function setBars(next: Bar[]) {
    onChange({ ...state, bars: next });
  }

  function pick(token: string) {
    if (sel) {
      setBars(
        bars.map((b, i) => {
          if (i !== sel.index) return b;
          if (b.length === 1) return [token];
          return sel.half === 0 ? [token, b[1]] : [b[0], token];
        }),
      );
    } else if (!full) {
      setBars([...bars, [token]]);
    }
  }

  function select(index: number, half: 0 | 1) {
    setSelection(sel && sel.index === index && sel.half === half ? null : { index, half });
  }

  function split() {
    if (!sel || !bar || bar.length !== 1) return;
    setBars(bars.map((b, i) => (i === sel.index ? [bar[0], bar[0]] : b)));
    setSelection({ index: sel.index, half: 1 });
  }

  function join() {
    if (!sel || !bar || bar.length !== 2) return;
    setBars(bars.map((b, i) => (i === sel.index ? [bar[0]] : b)));
    setSelection({ index: sel.index, half: 0 });
  }

  function remove() {
    if (!sel || bars.length <= 1) return;
    setBars(bars.filter((_, i) => i !== sel.index));
    setSelection(null);
  }

  function loadPreset(id: string) {
    const p = presets.find((x) => x.id === id);
    if (!p) return;
    setSelection(null);
    onChange(presetToState(p, bpm));
  }

  function transpose(semitones: number) {
    const pc = ((toPitchClass(tonic) + semitones + 12) % 12) as PitchClass;
    onChange({ ...state, tonic: preferredTonic(pc, mode) });
  }

  function commitRange() {
    if (rangeDraft === null) return;
    setBpm(rangeDraft);
    setRangeDraft(null);
  }

  function setBpm(n: number) {
    if (!Number.isFinite(n)) return;
    onChange({ ...state, bpm: Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(n))) });
  }

  // ---------- acordes, digitações e batidas ----------
  const chords = useMemo(
    () => bars.map((b) => b.map((t) => resolveChord(t, tonic, mode))),
    [bars, tonic, mode],
  );
  const distinct = useMemo(() => {
    const seen = new Map<string, { chord: ResolvedChord; voicing: Voicing | undefined }>();
    for (const c of chords.flat()) {
      if (c && !seen.has(c.symbol)) seen.set(c.symbol, { chord: c, voicing: firstVoicing(c, tuning) });
    }
    return [...seen.values()];
  }, [chords, tuning]);

  // ---------- loop ----------
  function stop() {
    playingRef.current = false;
    setPlaying(false);
    setCurrent(null);
    stopLoop();
  }

  // Tocando, toda mudança de progressão, tom, andamento ou afinação chama startLoop de novo:
  // o motor substitui o ciclo, sem parar antes.
  useEffect(() => {
    if (!playing) return;
    const voicings = new Map(distinct.map((d) => [d.chord.symbol, d.voicing]));
    const strums: StrumEvent[][][] = chords.map((barChords) =>
      barChords.map((c) => {
        const v = c ? voicings.get(c.symbol) : undefined;
        return v ? strumSchedule(voicingMidis(v, tuning), 'down') : [];
      }),
    );
    void startLoop(progressionSchedule(bars, { bpm }), strums, {
      onBeat: (b) => {
        if (playingRef.current) setCurrent(b.barIndex);
      },
    }).then((r) => {
      if (!r.ok && playingRef.current) {
        stop();
        setAudioFailed(true);
      }
    });
    // `chords`/`distinct` derivam de bars, tom, modo e afinação
  }, [playing, bars, chords, distinct, bpm, tuning]);

  useEffect(() => {
    if (maestroOn && playingRef.current) stop();
  }, [maestroOn]);

  // sair da página (fechar, trocar de rota) ou desmontar para o som
  useEffect(() => {
    window.addEventListener('pagehide', stop);
    document.addEventListener('astro:before-swap', stop);
    return () => {
      window.removeEventListener('pagehide', stop);
      document.removeEventListener('astro:before-swap', stop);
      playingRef.current = false;
      stopLoop();
    };
  }, []);

  function togglePlay() {
    if (playing) {
      stop();
      return;
    }
    onPlay();
    playingRef.current = true;
    setAudioFailed(false);
    setPlaying(true);
  }

  // ---------- render ----------
  const label = (c: ResolvedChord | null, token: string) => c?.symbol ?? formatDegree(token);

  return (
    <div className={styles.builder}>
      <section className={styles.palette} aria-label="Paleta de acordes">
        <HarmonicField
          tonic={tonic}
          mode={mode}
          kind={kind}
          onPick={pick}
          pickVerb={verb}
          pickDisabled={full && !sel}
        />
        <div className={styles.outside} role="group" aria-label="Fora do campo">
          <h3 className={styles.title}>Fora do campo</h3>
          {OUTSIDE[mode].map((token) => {
            const degree = formatDegree(token);
            return (
              <button
                key={token}
                type="button"
                className={styles.chip}
                aria-label={`${verb} ${degree}`}
                disabled={full && !sel}
                onClick={() => pick(token)}
              >
                <span className={styles.chipDegree}>{degree}</span>
                <span>{label(resolveChord(token, tonic, mode), token)}</span>
              </button>
            );
          })}
        </div>
      </section>

      <div className={styles.controls}>
        <div className={styles.field}>
          <label htmlFor={presetId} className={styles.label}>
            Começar de uma progressão pronta
          </label>
          <select
            id={presetId}
            className={styles.select}
            value=""
            onChange={(e) => loadPreset(e.currentTarget.value)}
          >
            <option value="">Escolha uma progressão</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className={styles.row} role="group" aria-label="Transpor">
          <button type="button" className={styles.button} onClick={() => transpose(-1)}>
            −½ tom
          </button>
          <button type="button" className={styles.button} onClick={() => transpose(1)}>
            +½ tom
          </button>
        </div>
      </div>

      <section aria-label="Progressão">
        <ol className={styles.bars} aria-label="Compassos">
          {bars.map((b, i) => (
            <li
              key={i}
              className={styles.bar}
              data-current={current === i}
              data-selected={sel?.index === i}
            >
              <span className={styles.barNumber} aria-hidden="true">
                {i + 1}
              </span>
              <div className={styles.halves}>
                {b.map((token, h) => {
                  const half = h as 0 | 1;
                  const c = chords[i]?.[h] ?? null;
                  const name =
                    b.length === 1
                      ? `Compasso ${i + 1}: ${label(c, token)}`
                      : `Compasso ${i + 1}, ${h + 1}ª metade: ${label(c, token)}`;
                  return (
                    <button
                      key={h}
                      type="button"
                      className={styles.barButton}
                      aria-label={name}
                      aria-pressed={sel?.index === i && sel.half === half}
                      onClick={() => select(i, half)}
                    >
                      <span className={styles.barChord} data-role="chord">
                        {label(c, token)}
                      </span>
                      <span className={styles.barDegree} data-role="degree">
                        {formatDegree(token)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ol>

        {sel && bar && (
          <div className={styles.row} role="group" aria-label={`Compasso ${sel.index + 1}`}>
            {bar.length === 1 ? (
              <button type="button" className={styles.button} onClick={split}>
                Dividir
              </button>
            ) : (
              <button type="button" className={styles.button} onClick={join}>
                Juntar
              </button>
            )}
            <button type="button" className={styles.button} onClick={remove} disabled={bars.length <= 1}>
              Remover
            </button>
          </div>
        )}
      </section>

      <div className={styles.transport}>
        <button
          type="button"
          className={styles.play}
          aria-pressed={playing}
          onClick={togglePlay}
          onPointerDown={() => void preloadSamples()}
        >
          <span aria-hidden="true">{playing ? '■ ' : '▶ '}</span>
          Tocar
        </button>
        <div className={styles.tempo} role="group" aria-labelledby={tempoId}>
          <span id={tempoId} className={styles.label}>
            Andamento
          </span>
          <input
            type="range"
            className={styles.range}
            aria-label="Andamento"
            min={BPM_MIN}
            max={BPM_MAX}
            value={rangeDraft ?? bpm}
            onChange={(e) => setRangeDraft(Number(e.currentTarget.value))}
            onPointerUp={commitRange}
            onPointerCancel={commitRange}
            onKeyUp={commitRange}
            onBlur={commitRange}
          />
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
              if (raw !== '' && n >= BPM_MIN && n <= BPM_MAX) setBpm(n);
            }}
            onBlur={() => setBpmDraft(null)}
          />
          <span className={styles.unit}>BPM</span>
        </div>
      </div>
      <div role="status" className={styles.status}>
        {audioFailed && LOOP_AUDIO_FAILED_MESSAGE}
      </div>

      <section className={styles.diagrams} aria-label="Desenhos dos acordes">
        <div className={styles.controls}>
          <TuningSelect />
        </div>
        <ul className={styles.diagramList}>
          {distinct.map(({ chord, voicing }) => (
            <li key={chord.symbol} className={styles.diagram}>
              <h3 className={styles.diagramTitle}>{chord.symbol}</h3>
              {voicing ? (
                <Fretboard
                  tuning={tuning}
                  orientation="vertical"
                  {...voicingDiagram(
                    chord.symbol,
                    voicing,
                    tuning,
                    labelMode,
                    chordNotes(chord.root, chord.quality),
                  )}
                  leftHanded={leftHanded}
                />
              ) : (
                <p className={styles.empty}>{noVoicingMessage(chord.symbol, tuning.name)}</p>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
