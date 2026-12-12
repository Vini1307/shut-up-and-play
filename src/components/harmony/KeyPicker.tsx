import {
  alternateTonic,
  keyTonics,
  noteSymbol,
  notePt,
  preferredTonic,
  toPitchClass,
  type Mode,
  type PitchClass,
  type SpelledNote,
} from '../../theory';
import styles from './harmony.module.css';

export interface KeyPickerProps {
  tonic: SpelledNote;
  mode: Mode;
  onChange: (tonic: SpelledNote, mode: Mode) => void;
}

const PITCH_CLASSES = Array.from({ length: 12 }, (_, i) => i as PitchClass);
const MODES: { id: Mode; label: string }[] = [
  { id: 'maior', label: 'Maior' },
  { id: 'menor', label: 'Menor' },
];

/** Tônica da mesma altura que seja um tom válido (≤ 7 acidentes) no modo. */
function tonicIn(tonic: SpelledNote, mode: Mode): SpelledNote {
  return keyTonics(mode).some((t) => t.letter === tonic.letter && t.alt === tonic.alt)
    ? tonic
    : preferredTonic(toPitchClass(tonic), mode);
}

export function KeyPicker({ tonic, mode, onChange }: KeyPickerProps) {
  const pc = toPitchClass(tonic);
  const alternate = alternateTonic(tonic, mode);

  return (
    <div className={styles.picker}>
      <div className={styles.group} role="group" aria-label="Tônica">
        {PITCH_CLASSES.map((p) => {
          const t = p === pc ? tonic : preferredTonic(p, mode);
          return (
            <button
              key={p}
              type="button"
              className={styles.keyButton}
              aria-pressed={p === pc}
              aria-label={`Tônica ${noteSymbol(t)} (${notePt(t)})`}
              onClick={() => onChange(t, mode)}
            >
              {noteSymbol(t)}
            </button>
          );
        })}
      </div>
      <div className={styles.group} role="group" aria-label="Modo">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={styles.keyButton}
            aria-pressed={m.id === mode}
            onClick={() => onChange(tonicIn(tonic, m.id), m.id)}
          >
            {m.label}
          </button>
        ))}
        {alternate && (
          <button
            type="button"
            className={styles.keyButton}
            aria-label="♯/♭"
            title={`Escrever como ${notePt(alternate)}`}
            onClick={() => onChange(alternate, mode)}
          >
            ♯/♭
          </button>
        )}
      </div>
    </div>
  );
}
