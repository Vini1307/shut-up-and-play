import { INTERVALS, type IntervalId } from '../../theory';
import styles from './IntervalExplorer.module.css';

export interface IntervalPickerProps {
  value: IntervalId;
  onChange: (id: IntervalId) => void;
}

/** Os 12 intervalos (abreviação + nome), como botões com `aria-pressed`. */
export function IntervalPicker({ value, onChange }: IntervalPickerProps) {
  return (
    <div className={styles.intervals} role="group" aria-label="Intervalo">
      {INTERVALS.map((i) => (
        <button
          key={i.id}
          type="button"
          className={styles.intervalButton}
          aria-pressed={i.id === value}
          onClick={() => onChange(i.id)}
        >
          <span className={styles.short}>{i.short}</span> <span className={styles.name}>{i.name}</span>
        </button>
      ))}
    </div>
  );
}
