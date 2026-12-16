import { useId } from 'react';
import { updateSettings } from '../settings/actions';
import { useSettings } from '../settings/useSettings';
import type { Settings } from '../../stores/settings';
import styles from './ChordExplorer.module.css';

const MODES: { id: Settings['labelMode']; label: string }[] = [
  { id: 'dedos', label: 'Dedos' },
  { id: 'notas', label: 'Notas' },
  { id: 'graus', label: 'Graus' },
];

/** O que aparece dentro das bolinhas do diagrama. Lê e grava `$settings.labelMode`. */
export function LabelModeToggle() {
  const { labelMode } = useSettings();
  const id = useId();
  return (
    <div className={styles.field}>
      <span id={id} className={styles.label}>
        Nas bolinhas
      </span>
      <div role="group" aria-labelledby={id} className={styles.toggle}>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            className={styles.toggleButton}
            aria-pressed={labelMode === m.id}
            onClick={() => updateSettings({ labelMode: m.id })}
          >
            {m.label}
          </button>
        ))}
      </div>
    </div>
  );
}
