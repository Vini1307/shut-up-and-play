import { useStore } from '@nanostores/react';
import { useId } from 'react';
import { updateSettings } from '../settings/actions';
import { $settings } from '../../stores/settings';
import { TUNINGS, getTuning, tuningLabel, type Tuning, type TuningId } from '../../theory';
import styles from './ChordExplorer.module.css';

/** Famílias de afinação, na ordem do seletor e do índice /afinacoes/. */
export const TUNING_FAMILIES: readonly { id: Tuning['family']; label: string }[] = [
  { id: 'padrao', label: 'Padrão' },
  { id: 'abaixada', label: 'Abaixadas' },
  { id: 'drop', label: 'Drop' },
  { id: 'aberta', label: 'Abertas' },
  { id: '7-cordas', label: '7 cordas' },
];

export interface TuningSelectProps {
  /** Afinação mostrada. Sem ela, o seletor lê `$settings.tuning` (e grava lá ao trocar). */
  value?: TuningId;
  /** Chamado ao escolher uma afinação (com `value`, quem chama decide o que gravar). */
  onChange?: (id: TuningId) => void;
}

/** Seletor das 15 afinações, agrupadas por família. */
export function TuningSelect({ value, onChange }: TuningSelectProps) {
  const { tuning: saved } = useStore($settings);
  const tuning = value ?? saved;
  const id = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        Afinação
      </label>
      <select
        id={id}
        className={styles.select}
        value={tuning}
        onChange={(e) => {
          const t = getTuning(e.currentTarget.value);
          if (!t) return;
          if (value === undefined) updateSettings({ tuning: t.id });
          onChange?.(t.id);
        }}
      >
        {TUNING_FAMILIES.map((f) => (
          <optgroup key={f.id} label={f.label}>
            {TUNINGS.filter((t) => t.family === f.id).map((t) => (
              <option key={t.id} value={t.id}>
                {`${t.name} · ${tuningLabel(t)}`}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
