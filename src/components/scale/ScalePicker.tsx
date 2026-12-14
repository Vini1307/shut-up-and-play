import { ROOTS, SCALE_TYPES, notePt, noteSymbol, type ScaleTypeId } from '../../theory';
import styles from './ScaleExplorer.module.css';

export interface ScalePickerProps {
  rootSlug: string;
  type: ScaleTypeId;
  onChange: (rootSlug: string, type: ScaleTypeId) => void;
}

/** Tônica (as 12 de ROOTS) e tipo (os 5 de SCALE_TYPES), como botões com `aria-pressed`. */
export function ScalePicker({ rootSlug, type, onChange }: ScalePickerProps) {
  return (
    <div className={styles.picker}>
      <div className={styles.roots} role="group" aria-label="Tônica">
        {ROOTS.map((r) => (
          <button
            key={r.slug}
            type="button"
            className={styles.pickButton}
            aria-pressed={r.slug === rootSlug}
            aria-label={`Tônica ${noteSymbol(r.note)} (${notePt(r.note)})`}
            onClick={() => onChange(r.slug, type)}
          >
            {noteSymbol(r.note)}
          </button>
        ))}
      </div>
      <div className={styles.types} role="group" aria-label="Tipo de escala">
        {SCALE_TYPES.map((t) => (
          <button
            key={t.id}
            type="button"
            className={styles.pickButton}
            aria-pressed={t.id === type}
            onClick={() => onChange(rootSlug, t.id)}
          >
            {t.name}
          </button>
        ))}
      </div>
    </div>
  );
}
