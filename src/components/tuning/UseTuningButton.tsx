import { useStore } from '@nanostores/react';
import { $settings } from '../../stores/settings';
import type { TuningId } from '../../theory';
import { updateSettings } from '../settings/actions';
import styles from './UseTuningButton.module.css';

export interface UseTuningButtonProps {
  tuningId: TuningId;
}

/** Grava a afinação da página como a afinação do site (acordes, popovers…). */
export function UseTuningButton({ tuningId }: UseTuningButtonProps) {
  const { tuning } = useStore($settings);
  const active = tuning === tuningId;
  return (
    <button
      type="button"
      className={styles.button}
      aria-pressed={active}
      onClick={() => updateSettings({ tuning: tuningId })}
    >
      {active ? 'Esta é a afinação do site' : 'Usar esta afinação no site'}
    </button>
  );
}
