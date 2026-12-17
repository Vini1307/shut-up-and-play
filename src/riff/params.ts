import { ROOTS, getTuning, keySlug, parseKeySlug, parseNote, toPitchClass, type TuningId } from '../theory';
import { MAX_SEED, RIFF_LEVELS, RIFF_SCALES, RIFF_TUNINGS, type RiffOptions } from './generate';

export const MIN_RIFF_BPM = 50;
export const MAX_RIFF_BPM = 180;

export const DEFAULT_RIFF: RiffOptions = {
  tonic: parseNote('E')!,
  scale: 'pentatonica-menor',
  tuning: 'padrao',
  level: 'facil',
  bars: 2,
  bpm: 90,
  seed: 1,
};

const MANAGED = ['tom', 'escala', 'afinacao', 'nivel', 'compassos', 'bpm', 'riff'];

/** Só dígitos e dentro da faixa; senão, o padrão. */
function readInt(raw: string | null, min: number, max: number, fallback: number): number {
  const n = /^\d+$/.test(raw ?? '') ? Number(raw) : NaN;
  return n >= min && n <= max ? n : fallback;
}

/** Afinação do riff: a do link, a salva em Ajustes ou a padrão, a primeira que servir. */
function readTuning(raw: string | null, saved: TuningId): TuningId {
  const ids = [getTuning(raw ?? '')?.id, saved];
  return ids.find((id) => id !== undefined && RIFF_TUNINGS.includes(id)) ?? DEFAULT_RIFF.tuning;
}

/**
 * Lê as opções da URL. Campo inválido cai no padrão, sem afetar os outros. `canonicalSearch` é
 * `null` se a URL já está canônica. `saved`: a afinação salva em Ajustes.
 */
export function readRiffParams(
  search: string,
  saved: TuningId,
): { options: RiffOptions; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  const tonic = parseKeySlug(params.get('tom') ?? '') ?? DEFAULT_RIFF.tonic;
  const options: RiffOptions = {
    // uma grafia por altura, a de ROOTS: Ré♯ vira Mi♭
    tonic: ROOTS.find((r) => toPitchClass(r.note) === toPitchClass(tonic))!.note,
    scale: RIFF_SCALES.find((s) => s === params.get('escala')) ?? DEFAULT_RIFF.scale,
    tuning: readTuning(params.get('afinacao'), saved),
    level: RIFF_LEVELS.find((l) => l === params.get('nivel')) ?? DEFAULT_RIFF.level,
    bars: params.get('compassos') === '1' ? 1 : DEFAULT_RIFF.bars,
    bpm: readInt(params.get('bpm'), MIN_RIFF_BPM, MAX_RIFF_BPM, DEFAULT_RIFF.bpm),
    seed: readInt(params.get('riff'), 1, MAX_SEED, DEFAULT_RIFF.seed),
  };

  const own = new URLSearchParams();
  const foreign = new URLSearchParams();
  params.forEach((value, key) => (MANAGED.includes(key) ? own : foreign).append(key, value));
  const canonical = riffSearch(options);
  if (`?${own}` === canonical) return { options, canonicalSearch: null };
  return { options, canonicalSearch: [canonical, foreign.toString()].filter(Boolean).join('&') };
}

/**
 * Query com todas as opções, os padrões também: a afinação padrão depende de quem abre o link, e
 * sem ela o riff seria outro.
 */
export function riffSearch(o: RiffOptions): string {
  const q = new URLSearchParams({
    tom: keySlug(o.tonic),
    escala: o.scale,
    afinacao: o.tuning,
    nivel: o.level,
    compassos: String(o.bars),
    bpm: String(o.bpm),
    riff: String(o.seed),
  });
  return `?${q}`;
}
