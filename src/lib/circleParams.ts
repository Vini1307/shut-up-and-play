import {
  keySlug,
  keyTonics,
  parseKeySlug,
  preferredTonic,
  toPitchClass,
  type KeyRef,
  type Mode,
  type SpelledNote,
} from '../theory';

export const DEFAULT_CIRCLE: KeyRef = { tonic: { letter: 'C', alt: 0 }, mode: 'maior' };

const MANAGED = ['tom', 'modo'];

/** Tônica sem armadura válida no modo (Sol♭ menor) vira a grafia usual do mesmo som. */
function validTonic(tonic: SpelledNote, mode: Mode): SpelledNote {
  const valid = keyTonics(mode).some((t) => t.letter === tonic.letter && t.alt === tonic.alt);
  return valid ? tonic : preferredTonic(toPitchClass(tonic), mode);
}

/** Lê `tom` e `modo`. Inválido: cai no padrão. `canonicalSearch` é `null` se a URL já está canônica. */
export function readCircleParams(search: string): { key: KeyRef; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  const mode: Mode = params.get('modo') === 'menor' ? 'menor' : DEFAULT_CIRCLE.mode;
  const tonic = validTonic(parseKeySlug(params.get('tom') ?? '') ?? DEFAULT_CIRCLE.tonic, mode);
  const key = { tonic, mode };

  const own = new URLSearchParams();
  params.forEach((value, name) => {
    if (MANAGED.includes(name)) own.append(name, value);
  });
  const canonical = own.toString() === circleSearch(key).replace(/^\?/, '');
  return { key, canonicalSearch: canonical ? null : circleSearch(key, search) };
}

/**
 * Query do tom, sem os padrões, na ordem `tom`, `modo`; `''` ou `?...`.
 * Com `current` (a query atual), os parâmetros de fora vêm depois.
 */
export function circleSearch(key: KeyRef, current = ''): string {
  const q = new URLSearchParams();
  const tom = keySlug(key.tonic);
  if (tom !== keySlug(DEFAULT_CIRCLE.tonic)) q.set('tom', tom);
  if (key.mode !== DEFAULT_CIRCLE.mode) q.set('modo', key.mode);
  new URLSearchParams(current).forEach((value, name) => {
    if (!MANAGED.includes(name)) q.append(name, value);
  });
  const s = q.toString();
  return s ? `?${s}` : '';
}
