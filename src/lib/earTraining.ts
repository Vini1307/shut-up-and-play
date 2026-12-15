import { INTERVALS } from '../theory';

export type EarMode = 'intervalos' | 'acordes';
export type EarSound = 'subindo' | 'descendo' | 'juntas';

export const EAR_CHORDS = ['maior', 'menor', 'dim', 'aum', '7', '7m', 'm7', 'm7b5'] as const;

export interface EarOptions {
  mode: EarMode;
  /** Ids dos itens escolhidos, na ordem canônica. */
  items: string[];
  sound: EarSound;
}

export const DEFAULT_ITEMS: Record<EarMode, readonly string[]> = {
  intervalos: ['quinta-justa', 'oitava'],
  acordes: ['maior', 'menor'],
};

export const DEFAULT_EAR: EarOptions = {
  mode: 'intervalos',
  items: [...DEFAULT_ITEMS.intervalos],
  sound: 'subindo',
};

export const EAR_PRESETS: Record<EarMode, readonly { id: string; label: string; items: readonly string[] }[]> = {
  intervalos: [
    { id: 'quinta-oitava', label: '5ª e 8ª', items: ['quinta-justa', 'oitava'] },
    { id: 'tercas', label: '3ª menor e 3ª maior', items: ['terca-menor', 'terca-maior'] },
    {
      id: 'pentatonica',
      label: '3ªs, 4ª e 5ª',
      items: ['terca-menor', 'terca-maior', 'quarta-justa', 'quinta-justa'],
    },
    { id: 'todos', label: 'Todos', items: INTERVALS.map((i) => i.id) },
  ],
  acordes: [
    { id: 'maior-menor', label: 'Maior e menor', items: ['maior', 'menor'] },
    { id: 'com-setima', label: 'Maior, menor e 7', items: ['maior', 'menor', '7'] },
    { id: 'triades', label: 'Tríades', items: ['maior', 'menor', 'dim', 'aum'] },
    { id: 'tetrades', label: 'Tétrades', items: ['7', '7m', 'm7', 'm7b5'] },
  ],
};

const SOUNDS: readonly EarSound[] = ['subindo', 'descendo', 'juntas'];
const MANAGED = ['modo', 'itens', 'som'];

/** Ids do modo na ordem canônica. */
export function earItemIds(mode: EarMode): readonly string[] {
  return mode === 'acordes' ? EAR_CHORDS : INTERVALS.map((i) => i.id);
}

/** Lê `modo`, `itens` e `som`. Inválido: cai no padrão. `canonicalSearch` é `null` se a URL já está canônica. */
export function readEarParams(search: string): { options: EarOptions; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  const mode: EarMode = params.get('modo') === 'acordes' ? 'acordes' : 'intervalos';
  const wanted = new Set((params.get('itens') ?? '').split(','));
  const items = earItemIds(mode).filter((id) => wanted.has(id));
  const rawSound = params.get('som');
  const sound = mode === 'intervalos' ? (SOUNDS.find((s) => s === rawSound) ?? 'subindo') : 'subindo';
  const options: EarOptions = {
    mode,
    items: items.length >= 2 ? items : [...DEFAULT_ITEMS[mode]],
    sound,
  };

  const own = new URLSearchParams();
  const foreign = new URLSearchParams();
  params.forEach((value, key) => (MANAGED.includes(key) ? own : foreign).append(key, value));
  const canonicalOwn = earSearch(options);
  if (serialize(own) === canonicalOwn.replace(/^\?/, '')) return { options, canonicalSearch: null };
  const rest = foreign.toString();
  const base = canonicalOwn.replace(/^\?/, '');
  const joined = [base, rest].filter(Boolean).join('&');
  return { options, canonicalSearch: joined ? `?${joined}` : '' };
}

/** Vírgula literal, como em `?itens=maior,menor`. */
function serialize(q: URLSearchParams): string {
  return q.toString().replace(/%2C/gi, ',');
}

/** Query do estado, sem os padrões, na ordem `modo`, `itens`, `som`; `''` ou `?...`. */
export function earSearch(o: EarOptions): string {
  const q = new URLSearchParams();
  if (o.mode === 'acordes') q.set('modo', 'acordes');
  const items = earItemIds(o.mode).filter((id) => o.items.includes(id));
  if (items.join(',') !== DEFAULT_ITEMS[o.mode].join(',')) q.set('itens', items.join(','));
  if (o.mode === 'intervalos' && o.sound !== 'subindo') q.set('som', o.sound);
  const s = serialize(q);
  return s ? `?${s}` : '';
}

/** `/ouvido/` + busca, sem a base (quem usa passa por `url()`). */
export function earPath(o: Partial<EarOptions>): string {
  const mode = o.mode ?? DEFAULT_EAR.mode;
  return `/ouvido/${earSearch({
    mode,
    items: o.items ?? [...DEFAULT_ITEMS[mode]],
    sound: o.sound ?? DEFAULT_EAR.sound,
  })}`;
}
