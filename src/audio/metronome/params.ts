import { METERS, beatsPerBar, defaultAccents, type Accent, type Meter, type Subdivision } from './pattern';

export interface MetronomeParams {
  bpm: number;
  meter: Meter;
  subdivision: Subdivision;
  swing: number;
  accents: Accent[];
}

/** Parâmetros só de leitura: quem precisa editar copia (`accents: [...DEFAULT_PARAMS.accents]`). */
export type ReadonlyParams = Readonly<Omit<MetronomeParams, 'accents'>> & { readonly accents: readonly Accent[] };

export const DEFAULT_PARAMS: ReadonlyParams = Object.freeze({
  bpm: 80,
  meter: '4/4',
  subdivision: 1,
  swing: 50,
  accents: Object.freeze(defaultAccents('4/4')),
});

function clampInt(raw: string | null, min: number, max: number, fallback: number): number {
  if (raw === null || raw.trim() === '') return fallback;
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function toSearch(p: ReadonlyParams): string {
  const q: string[] = [];
  if (p.bpm !== DEFAULT_PARAMS.bpm) q.push(`bpm=${p.bpm}`);
  if (p.meter !== DEFAULT_PARAMS.meter) q.push(`compasso=${p.meter.replace('/', '-')}`);
  if (p.subdivision !== 1) q.push(`sub=${p.subdivision}`);
  if (p.swing !== 50) q.push(`swing=${p.swing}`);
  const def = defaultAccents(p.meter).join('');
  if (p.accents.join('') !== def) q.push(`acentos=${p.accents.join('')}`);
  return q.length ? `?${q.join('&')}` : '';
}

export function parseParams(search: string): { params: MetronomeParams; canonicalSearch: string | null } {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const q = new URLSearchParams(raw);
  const meterRaw = (q.get('compasso') ?? '').replace('-', '/');
  const meter = (METERS as readonly string[]).includes(meterRaw) ? (meterRaw as Meter) : '4/4';
  const acentos = q.get('acentos') ?? '';
  const accents =
    acentos.length === beatsPerBar(meter) && /^[anm]+$/.test(acentos)
      ? (acentos.split('') as Accent[])
      : defaultAccents(meter);
  const params: MetronomeParams = {
    bpm: clampInt(q.get('bpm'), 30, 250, 80),
    meter,
    subdivision: clampInt(q.get('sub'), 1, 4, 1) as Subdivision,
    swing: clampInt(q.get('swing'), 50, 75, 50),
    accents,
  };
  const canonical = toSearch(params);
  return { params, canonicalSearch: canonical === (raw ? `?${raw}` : '') ? null : canonical };
}
