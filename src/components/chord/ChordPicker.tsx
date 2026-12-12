import { useLayoutEffect, useState } from 'react';
import { chordPath } from '../../lib/chordRoutes';
import {
  MVP_QUALITY_IDS,
  ROOTS,
  chordNamePt,
  chordSymbol,
  getQuality,
  notePt,
  noteSymbol,
  type ChordQuality,
} from '../../theory';
import styles from './ChordPicker.module.css';

const DEFAULT_ROOT = 'do';

const GROUP_LABELS: Record<Exclude<ChordQuality['group'], 'extensao'>, string> = {
  triade: 'Tríades',
  power: 'Power chord',
  tetrade: 'Tétrades',
  'sus-add': 'Suspensos e add',
};

/** Os 13 tipos do MVP em blocos por `group`, na ordem de MVP_QUALITY_IDS. */
export const QUALITY_GROUPS = Object.entries(GROUP_LABELS).map(([group, label]) => ({
  group,
  label,
  ids: MVP_QUALITY_IDS.filter((id) => getQuality(id).group === group),
}));

/** `?raiz=` válido → slug; ausente ou inválido → null. */
function rootFromSearch(search: string): string | null {
  const raw = new URLSearchParams(search).get('raiz');
  return ROOTS.some((r) => r.slug === raw) ? raw : null;
}

/** Troca só a query (sem recarregar); Dó é o padrão e não precisa de query. */
function writeRootToUrl(slug: string): void {
  const params = new URLSearchParams(window.location.search);
  if (slug === DEFAULT_ROOT) params.delete('raiz');
  else params.set('raiz', slug);
  const qs = params.toString();
  const { pathname, hash } = window.location;
  window.history.replaceState(window.history.state, '', pathname + (qs ? `?${qs}` : '') + hash);
}

/**
 * Índice de acordes no celular: 12 botões de raiz e a lista dos 13 tipos dessa raiz.
 * O HTML estático sai com Dó; a raiz de `?raiz=` entra antes da pintura.
 */
export function ChordPicker() {
  const [rootSlug, setRootSlug] = useState(DEFAULT_ROOT);
  // marca a ilha como hidratada (o HTML estático não tem os cliques)
  const [ready, setReady] = useState(false);

  useLayoutEffect(() => {
    const fromUrl = rootFromSearch(window.location.search);
    if (fromUrl) setRootSlug(fromUrl);
    else if (new URLSearchParams(window.location.search).has('raiz')) writeRootToUrl(DEFAULT_ROOT);
    setReady(true);
  }, []);

  const root = (ROOTS.find((r) => r.slug === rootSlug) ?? ROOTS[0]!).note;

  function choose(slug: string) {
    setRootSlug(slug);
    writeRootToUrl(slug);
  }

  return (
    <div className={styles.picker} data-chord-picker="" data-ready={ready ? '' : undefined}>
      <div className={styles.roots} role="group" aria-label="Raiz">
        {ROOTS.map((r) => (
          <button
            key={r.slug}
            type="button"
            className={styles.root}
            aria-pressed={r.slug === rootSlug}
            onClick={() => choose(r.slug)}
          >
            <span className={`chord-name ${styles.rootSymbol}`}>{noteSymbol(r.note)}</span>{' '}
            <span className={styles.rootName}>{notePt(r.note)}</span>
          </button>
        ))}
      </div>

      <h2 className={styles.title}>Acordes com raiz em {notePt(root)}</h2>
      {QUALITY_GROUPS.map((g) => (
        <section key={g.group} className={styles.group} aria-label={g.label}>
          <h3 className={styles.groupTitle}>{g.label}</h3>
          <ul className={styles.list} role="list">
            {g.ids.map((id) => (
              <li key={id}>
                <a className={styles.item} href={chordPath(rootSlug, id)}>
                  <span className={`chord-name ${styles.symbol}`}>{chordSymbol(root, id)}</span>{' '}
                  <span className={styles.name}>{chordNamePt(root, id)}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
