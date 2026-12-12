import {
  MVP_QUALITY_IDS,
  ROOTS,
  getTuning,
  toPitchClass,
  type ChordQualityId,
  type SpelledNote,
  type TuningId,
} from '../theory';
import { url } from './url';

/**
 * `keepPadrao`: links com afinação fixa mantêm `?afinacao=padrao`, senão a página de acorde
 * cairia na afinação salva do visitante.
 */
export function chordPath(
  rootSlug: string,
  quality: ChordQualityId,
  tuningId?: TuningId,
  keepPadrao = false,
): string {
  const query = tuningId && (keepPadrao || tuningId !== 'padrao') ? `?afinacao=${tuningId}` : '';
  return url(`/acordes/${rootSlug}/${quality}/${query}`);
}

export function chordStaticPaths(): {
  params: { raiz: string; tipo: string };
  props: { rootSlug: string; quality: ChordQualityId };
}[] {
  return ROOTS.flatMap((r) =>
    MVP_QUALITY_IDS.map((quality) => ({
      params: { raiz: r.slug, tipo: quality },
      props: { rootSlug: r.slug, quality },
    })),
  );
}

/**
 * Lê `?afinacao=`. `canonicalSearch` só vem preenchido quando a URL precisa ser
 * reescrita: alias → ID canônico, ou parâmetro inválido → removido ('').
 */
export function resolveTuningParam(
  search: string,
  fallback: TuningId,
): { tuning: TuningId; canonicalSearch: string | null } {
  const raw = new URLSearchParams(search).get('afinacao');
  if (raw === null) return { tuning: fallback, canonicalSearch: null };
  const t = getTuning(raw);
  if (!t) return { tuning: fallback, canonicalSearch: '' };
  return {
    tuning: t.id,
    canonicalSearch: t.id === raw ? null : `?afinacao=${t.id}`,
  };
}

export function chordFromSlugs(
  raiz: string,
  tipo: string,
): { root: SpelledNote; rootSlug: string; quality: ChordQualityId } | null {
  const r = ROOTS.find((x) => x.slug === raiz);
  const quality = MVP_QUALITY_IDS.find((id) => id === tipo);
  if (!r || !quality) return null;
  return { root: r.note, rootSlug: r.slug, quality };
}

/** Slug da raiz canônica com a mesma altura (D♭ → "do-sustenido"): enarmonia vira link, não página nova. */
export function rootSlugForNote(n: SpelledNote): string {
  const pc = toPitchClass(n);
  return ROOTS.find((r) => toPitchClass(r.note) === pc)!.slug;
}
