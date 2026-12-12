import {
  keySlug,
  keyTonics,
  parseDegree,
  parseKeySlug,
  preferredTonic,
  toPitchClass,
  type Mode,
  type SpelledNote,
} from '../theory';

/** Um compasso: 1 grau, ou 2 graus que dividem o compasso ao meio. */
export type Bar = [string] | [string, string];

export const MAX_BARS = 12;
export const DEFAULT_PROGRESSION_ID = 'pop-i-v-vi-iv';

const DEFAULT_BPM = 80;
const MIN_BPM = 40;
const MAX_BPM = 200;

export interface ProgressionState {
  tonic: SpelledNote;
  mode: Mode;
  bars: Bar[];
  bpm: number;
}

/** Uma progressão pronta da coleção `progressions`, no formato que a ilha recebe. */
export interface ProgressionPreset {
  id: string;
  name: string;
  mode: Mode;
  /** Um item por compasso; `vi7_v7` divide o compasso ao meio. */
  bars: string[];
  /** Slug da tônica (`la`, `re-bemol`). */
  defaultTonic: string;
}

/** Estado de uma progressão pronta no seu tom padrão. Lança erro se `defaultTonic` for inválido. */
export function presetToState(p: ProgressionPreset, bpm = DEFAULT_BPM): ProgressionState {
  const tonic = parseKeySlug(p.defaultTonic);
  if (!tonic) throw new Error(`defaultTonic inválido em ${p.id}: ${p.defaultTonic}`);
  return { tonic, mode: p.mode, bars: p.bars.map((b) => b.split('_') as Bar), bpm };
}

export function serializeBars(bars: Bar[]): string {
  return bars.map((b) => b.join('_')).join('-');
}

/** Descarta graus inválidos e corta em MAX_BARS. */
export function parseBars(p: string): Bar[] {
  const bars: Bar[] = [];
  for (const raw of p.split('-')) {
    const parts = raw.split('_');
    if (parts.length > 2) continue;
    const valid = parts.filter((t) => parseDegree(t) !== null);
    if (valid.length === 1) bars.push([valid[0]!]);
    else if (valid.length === 2) bars.push([valid[0]!, valid[1]!]);
    if (bars.length === MAX_BARS) break;
  }
  return bars;
}

export function writeProgressionState(s: ProgressionState): string {
  const q = new URLSearchParams();
  q.set('tom', keySlug(s.tonic));
  q.set('modo', s.mode);
  q.set('p', serializeBars(s.bars));
  q.set('bpm', String(s.bpm));
  return `?${q.toString()}`;
}

function readBpm(raw: string | null): number {
  if (raw === null || raw.trim() === '') return DEFAULT_BPM;
  const n = Number(raw);
  if (!Number.isFinite(n)) return DEFAULT_BPM;
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(n)));
}

/**
 * Lê `tom`, `modo`, `p` e `bpm`. `canonicalSearch` só vem preenchido quando a URL
 * precisa ser reescrita (valor inválido, fora de faixa ou enarmônico). Sem nenhum
 * dos parâmetros, não há o que reescrever.
 */
export function readProgressionState(
  search: string,
  fallback: ProgressionState,
): { state: ProgressionState; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  if (!['tom', 'modo', 'p', 'bpm'].some((k) => params.has(k))) {
    return { state: fallback, canonicalSearch: null };
  }

  const rawMode = params.get('modo');
  const mode: Mode = rawMode === 'maior' || rawMode === 'menor' ? rawMode : fallback.mode;

  const parsedTonic = parseKeySlug(params.get('tom') ?? '');
  let tonic = parsedTonic ?? fallback.tonic;
  if (!keyTonics(mode).some((t) => t.letter === tonic.letter && t.alt === tonic.alt)) {
    tonic = preferredTonic(toPitchClass(tonic), mode);
  }

  const parsedBars = parseBars(params.get('p') ?? '');
  const bars = parsedBars.length > 0 ? parsedBars : fallback.bars;

  const state: ProgressionState = { tonic, mode, bars, bpm: readBpm(params.get('bpm')) };
  const canonical = writeProgressionState(state);
  const current = search.startsWith('?') ? search : `?${search}`;
  return { state, canonicalSearch: canonical === current ? null : canonical };
}
