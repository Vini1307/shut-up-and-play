import { INTERVALS, ROOTS, getInterval, type IntervalId, type TuningId } from '../theory';
import { url } from './url';

export { resolveTuningParam } from './chordRoutes';

export const INTERVAL_IDS: readonly IntervalId[] = INTERVALS.map((i) => i.id);

const DEFAULT_ROOT = 'la';
const DEFAULT_INTERVAL: IntervalId = 'quinta-justa';

/** Caminho da página de um intervalo; omite `tonica=la` e `afinacao=padrao` (salvo com `keepPadrao`). */
export function intervalPath(
  id: IntervalId,
  opts: { root?: string; tuning?: TuningId; keepPadrao?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (opts.root && opts.root !== DEFAULT_ROOT) params.set('tonica', opts.root);
  if (opts.tuning && (opts.keepPadrao || opts.tuning !== 'padrao')) params.set('afinacao', opts.tuning);
  const query = params.toString();
  return url(`/intervalos/${id}/${query ? `?${query}` : ''}`);
}

/** Caminho do índice; omite os padrões (5J, Lá, afinação padrão). */
export function intervalsIndexPath(opts: { id?: IntervalId; root?: string; tuning?: TuningId } = {}): string {
  const params = new URLSearchParams();
  if (opts.id && opts.id !== DEFAULT_INTERVAL) params.set('intervalo', opts.id);
  if (opts.root && opts.root !== DEFAULT_ROOT) params.set('tonica', opts.root);
  if (opts.tuning && opts.tuning !== 'padrao') params.set('afinacao', opts.tuning);
  const query = params.toString();
  return url(`/intervalos/${query ? `?${query}` : ''}`);
}

export function intervalStaticPaths(): { params: { intervalo: string }; props: { id: IntervalId } }[] {
  return INTERVAL_IDS.map((id) => ({ params: { intervalo: id }, props: { id } }));
}

/** "Quinta justa (5J)". */
export function intervalTitle(id: IntervalId): string {
  const i = getInterval(id);
  return `${i.name} (${i.short})`;
}

function resolveParam<T extends string>(
  search: string,
  key: string,
  fallback: T,
  valid: (raw: string) => T | null,
): { value: T; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  const raw = params.get(key);
  if (raw === null) return { value: fallback, canonicalSearch: null };
  const v = valid(raw);
  if (v !== null) return { value: v, canonicalSearch: null };
  params.delete(key);
  const rest = params.toString();
  return { value: fallback, canonicalSearch: rest ? `?${rest}` : '' };
}

/** Lê `?tonica=` (slug de ROOTS). Inválido: cai em Lá e `canonicalSearch` traz a busca sem o parâmetro. */
export function resolveRootParam(search: string): { root: string; canonicalSearch: string | null } {
  const { value, canonicalSearch } = resolveParam(search, 'tonica', DEFAULT_ROOT, (raw) =>
    ROOTS.find((r) => r.slug === raw)?.slug ?? null,
  );
  return { root: value, canonicalSearch };
}

/** Lê `?intervalo=` (id). Inválido: cai em quinta justa e `canonicalSearch` traz a busca sem o parâmetro. */
export function resolveIntervalParam(search: string): { id: IntervalId; canonicalSearch: string | null } {
  const { value, canonicalSearch } = resolveParam(search, 'intervalo', DEFAULT_INTERVAL, (raw) =>
    INTERVAL_IDS.find((i) => i === raw) ?? null,
  );
  return { id: value, canonicalSearch };
}
