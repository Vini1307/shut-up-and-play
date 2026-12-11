import { useStore } from '@nanostores/react';
import { useLayoutEffect, useMemo } from 'react';
import { chordFromSlugs, resolveTuningParam } from '../../lib/chordRoutes';
import { updateSettings } from '../settings/actions';
import { $settings } from '../../stores/settings';
import {
  chordSymbol,
  generateVoicings,
  getTuning,
  type ChordQualityId,
  type TuningId,
} from '../../theory';
import { ChordCard } from './ChordCard';
import { LabelModeToggle } from './LabelModeToggle';
import { TuningSelect } from './TuningSelect';
import styles from './ChordExplorer.module.css';

export interface ChordExplorerProps {
  rootSlug: string;
  quality: ChordQualityId;
}

/** Troca só a query da URL (sem recarregar). `search` vazio remove a query. */
function replaceSearch(search: string): void {
  const { pathname, hash } = window.location;
  window.history.replaceState(window.history.state, '', pathname + search + hash);
}

/** Grava a afinação em `?afinacao=`; a padrão não precisa de query (como em `chordPath`). */
function writeTuningToUrl(id: TuningId): void {
  const params = new URLSearchParams(window.location.search);
  if (id === 'padrao') params.delete('afinacao');
  else params.set('afinacao', id);
  const qs = params.toString();
  replaceSearch(qs ? `?${qs}` : '');
}

/** Ferramenta da página de acorde: afinação, rótulo das bolinhas e o cartão do acorde. */
export function ChordExplorer({ rootSlug, quality }: ChordExplorerProps) {
  const chord = useMemo(() => chordFromSlugs(rootSlug, quality), [rootSlug, quality]);
  const { tuning: tuningId } = useStore($settings);
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;

  // a URL manda: ?afinacao= válido vira a afinação escolhida; alias é reescrito para o ID
  // canônico e valor inválido some da URL. Antes da pintura, para não piscar outro diagrama.
  useLayoutEffect(() => {
    const { tuning: fromUrl, canonicalSearch } = resolveTuningParam(
      window.location.search,
      $settings.get().tuning,
    );
    if (fromUrl !== $settings.get().tuning) updateSettings({ tuning: fromUrl });
    if (canonicalSearch !== null) replaceSearch(canonicalSearch);
  }, []);

  const count = useMemo(
    () => (chord ? generateVoicings(chord.root, chord.quality, tuning).length : 0),
    [chord, tuning],
  );

  if (!chord) return null;

  function backToStandard() {
    updateSettings({ tuning: 'padrao' });
    writeTuningToUrl('padrao');
  }

  return (
    <div className={styles.explorer}>
      <div className={styles.controls}>
        <TuningSelect onChange={writeTuningToUrl} />
        <LabelModeToggle />
      </div>

      {count > 0 ? (
        <ChordCard root={chord.root} quality={chord.quality} tuning={tuning} />
      ) : (
        <div className={styles.empty} role="status">
          <p>{`Não achamos uma digitação confortável de ${chordSymbol(chord.root, chord.quality)} em ${tuning.name}.`}</p>
          {tuning.id !== 'padrao' && (
            <button type="button" className={styles.emptyButton} onClick={backToStandard}>
              Ver na afinação padrão
            </button>
          )}
        </div>
      )}
    </div>
  );
}
