import { ROOTS, SCALE_GROUPS, notePt, noteSymbol, type ScaleType, type ScaleTypeId } from '../../theory';
import styles from './ScaleExplorer.module.css';

export interface ScalePickerProps {
  rootSlug: string;
  type: ScaleTypeId;
  onChange: (rootSlug: string, type: ScaleTypeId) => void;
}

const [FIRST, ...MORE] = SCALE_GROUPS;

/**
 * Tônica (as 12 de ROOTS) e tipo, como botões com `aria-pressed`. As primeiras escalas ficam à
 * vista; os outros grupos, dentro de "Mais escalas", que já vem aberto na página de uma delas.
 */
export function ScalePicker({ rootSlug, type, onChange }: ScalePickerProps) {
  const current = MORE.flatMap((g) => g.types).find((t) => t.id === type);
  const typeButtons = (types: readonly ScaleType[]) =>
    types.map((t) => (
      <button
        key={t.id}
        type="button"
        className={styles.pickButton}
        aria-pressed={t.id === type}
        onClick={() => onChange(rootSlug, t.id)}
      >
        {t.name}
      </button>
    ));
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
        {typeButtons(FIRST!.types)}
      </div>
      <details className={styles.more} open={current !== undefined}>
        <summary className={styles.moreSummary} data-current={current ? '' : undefined}>
          {current ? `Mais escalas (atual: ${current.name})` : 'Mais escalas'}
        </summary>
        <div className={styles.moreGroups}>
          {MORE.map((g) => (
            <div key={g.id} className={styles.group} role="group" aria-labelledby={`escalas-${g.id}`}>
              <p id={`escalas-${g.id}`} className={styles.groupName}>
                {g.name}
              </p>
              <div className={styles.types}>{typeButtons(g.types)}</div>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
