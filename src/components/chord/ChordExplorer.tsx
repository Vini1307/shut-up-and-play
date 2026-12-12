import { useLayoutEffect, useMemo, useState } from 'react';
import { chordFromSlugs, resolveTuningParam } from '../../lib/chordRoutes';
import { tuningPath } from '../../lib/tuningRoutes';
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
import { noVoicingMessage } from './diagram';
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
  // a afinação da página vive em estado local: a do link não mexe na salva em `$settings`
  const [tuningId, setTuningId] = useState<TuningId>(() => $settings.get().tuning);
  const tuning = getTuning(tuningId) ?? getTuning('padrao')!;

  // a URL manda: ?afinacao= válido vira a afinação da página; alias é reescrito para o ID
  // canônico e valor inválido some da URL. Sem query, a afinação salva entra na URL para o link
  // copiado levá-la. Antes da pintura, para não piscar outro diagrama.
  useLayoutEffect(() => {
    const saved = $settings.get().tuning;
    const { tuning: fromUrl, canonicalSearch } = resolveTuningParam(window.location.search, saved);
    setTuningId(fromUrl);
    if (canonicalSearch !== null) replaceSearch(canonicalSearch);
    else if (!new URLSearchParams(window.location.search).has('afinacao')) writeTuningToUrl(saved);
  }, []);

  const count = useMemo(
    () => (chord ? generateVoicings(chord.root, chord.quality, tuning).length : 0),
    [chord, tuning],
  );

  if (!chord) return null;

  /** Escolha explícita: vale para a página, para `$settings` e para a URL. */
  function choose(id: TuningId) {
    setTuningId(id);
    updateSettings({ tuning: id });
    writeTuningToUrl(id);
  }

  return (
    <div className={styles.explorer}>
      <div className={styles.controls}>
        <TuningSelect value={tuningId} onChange={choose} />
        <LabelModeToggle />
      </div>
      {tuning.id !== 'padrao' && (
        <a className={styles.tuningLink} href={tuningPath(tuning.id)}>
          {`Sobre a afinação ${tuning.name}`}
        </a>
      )}

      {count > 0 ? (
        <ChordCard root={chord.root} quality={chord.quality} tuning={tuning} />
      ) : (
        <div className={styles.empty} role="status">
          <p>{noVoicingMessage(chordSymbol(chord.root, chord.quality), tuning.name)}</p>
          {tuning.id !== 'padrao' && (
            <button type="button" className={styles.emptyButton} onClick={() => choose('padrao')}>
              Ver na afinação padrão
            </button>
          )}
        </div>
      )}
    </div>
  );
}
