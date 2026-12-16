import { ROOTS, SCALE_TYPES, notePt, scaleTonic, type ScaleTypeId, type SpelledNote, type TuningId } from '../theory';
import { url } from './url';

export { resolveTuningParam } from './chordRoutes';

export const SCALE_TYPE_IDS: readonly ScaleTypeId[] = SCALE_TYPES.map((t) => t.id);

/**
 * Caminho da página de escala; omite `afinacao=padrao` (salvo com `keepPadrao`, como em
 * `chordPath`: senão a página cairia na afinação salva do visitante) e `desenho` vazio.
 */
export function scalePath(
  rootSlug: string,
  type: ScaleTypeId,
  opts: { tuning?: TuningId; shape?: number; keepPadrao?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (opts.tuning && (opts.keepPadrao || opts.tuning !== 'padrao')) params.set('afinacao', opts.tuning);
  if (opts.shape) params.set('desenho', String(opts.shape));
  const query = params.toString();
  return url(`/escalas/${rootSlug}/${type}/${query ? `?${query}` : ''}`);
}

const TITLE_SUFFIX: Record<ScaleTypeId, string> = {
  maior: 'maior',
  menor: 'menor natural',
  'pentatonica-menor': 'pentatônica menor',
  'pentatonica-maior': 'pentatônica maior',
  blues: 'blues',
  'menor-harmonica': 'menor harmônica',
  'frigio-dominante': 'frígio dominante',
  frigio: 'frígio',
  dorico: 'dórico',
  lidio: 'lídio',
  mixolidio: 'mixolídio',
  locrio: 'lócrio',
  hirajoshi: 'hirajoshi',
  'in-sen': 'in-sen',
  iwato: 'iwato',
  kumoijoshi: 'kumoijoshi',
  yo: 'yo',
};

/** Nome da escala com a tônica escrita como foi dada. */
export function scaleName(tonic: SpelledNote, type: ScaleTypeId): string {
  return `${notePt(tonic)} ${TITLE_SUFFIX[type]}`;
}

/**
 * Nome da escala com a tônica, como no título da página: "Lá pentatônica menor", "Fá♯ menor
 * natural". A tônica sai na grafia de `scaleTonic` ("Sol♯ frígio" na página `la-bemol`).
 */
export function scaleTitle(root: SpelledNote, type: ScaleTypeId): string {
  return scaleName(scaleTonic(root, type), type);
}

/** Quando a escala é escrita na enarmônica, o nome pela tônica da URL: "Lá♭ frígio". Senão, `null`. */
export function sameSoundTitle(root: SpelledNote, type: ScaleTypeId): string | null {
  const name = scaleName(root, type);
  return name === scaleTitle(root, type) ? null : name;
}

export function scaleStaticPaths(): {
  params: { raiz: string; tipo: string };
  props: { rootSlug: string; type: ScaleTypeId };
}[] {
  return ROOTS.flatMap((r) =>
    SCALE_TYPE_IDS.map((type) => ({
      params: { raiz: r.slug, tipo: type },
      props: { rootSlug: r.slug, type },
    })),
  );
}

export function scaleFromSlugs(
  raiz: string,
  tipo: string,
): { tonic: SpelledNote; rootSlug: string; type: ScaleTypeId } | null {
  const r = ROOTS.find((x) => x.slug === raiz);
  const type = SCALE_TYPE_IDS.find((id) => id === tipo);
  if (!r || !type) return null;
  return { tonic: scaleTonic(r.note, type), rootSlug: r.slug, type };
}

/**
 * Lê `?desenho=` (1…count). Sem parâmetro: braço inteiro. Inválido: braço inteiro e
 * `canonicalSearch` traz a busca sem o parâmetro ('' se não sobrar nada), como em `resolveTuningParam`.
 */
export function resolveShapeParam(
  search: string,
  count: number,
): { shape: number | null; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  const raw = params.get('desenho');
  if (raw === null) return { shape: null, canonicalSearch: null };
  const n = Number(raw);
  if (/^[1-9]\d*$/.test(raw) && n <= count) return { shape: n, canonicalSearch: null };
  params.delete('desenho');
  const rest = params.toString();
  return { shape: null, canonicalSearch: rest ? `?${rest}` : '' };
}
