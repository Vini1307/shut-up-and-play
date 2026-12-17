// Lógica pura do painel da home para quem volta: acorde/música do dia, próximo passo da trilha
// e alvo do cartão "Continuar". Sem DOM e sem base: o chamador aplica `url()`.
import { MAX_SEED, RIFF_SCALES, type RiffOptions } from '../riff/generate';
import { DEFAULT_RIFF } from '../riff/params';
import type { Progress } from '../stores/progress';
import { ROOTS, parseChordSymbol, toPitchClass, type TuningId } from '../theory';
import { LEVEL_NAMES, levelPath } from './trail';
import {
  isCriterionDone,
  localDay,
  TRACK_IDS,
  TRACK_LABELS,
  type Criterion,
  type TrackId,
} from './trailProgress';

export interface PanelLevel {
  level: number;
  name: string;
  tracks: { track: TrackId; criterion: Criterion }[];
}

export interface PanelSong {
  id: string;
  title: string;
  artist: string;
  /** Sem base. */
  path: string;
  /** Em cifra: `Em`, `F#`. */
  key: string;
  tuning: TuningId;
  capo: number;
  fromPlaylist: boolean;
}

/** Acordes abertos do nível 1, em ordem: um por dia, em rodízio. */
export const DAY_CHORDS: readonly { root: string; quality: 'maior' | 'menor'; symbol: string }[] = [
  { root: 'E', quality: 'menor', symbol: 'Em' },
  { root: 'A', quality: 'menor', symbol: 'Am' },
  { root: 'E', quality: 'maior', symbol: 'E' },
  { root: 'A', quality: 'maior', symbol: 'A' },
  { root: 'D', quality: 'maior', symbol: 'D' },
  { root: 'G', quality: 'maior', symbol: 'G' },
  { root: 'C', quality: 'maior', symbol: 'C' },
  { root: 'D', quality: 'menor', symbol: 'Dm' },
];

/** Dias inteiros desde 1970-01-01 pelo dia local (imune a fuso e horário de verão). */
export function dayNumber(d: Date): number {
  const [y, m, day] = localDay(d).split('-').map(Number) as [number, number, number];
  return Math.round(Date.UTC(y, m - 1, day) / 86_400_000);
}

export function pickOfDay<T>(items: readonly T[], d: Date): T | undefined {
  if (items.length === 0) return undefined;
  return items[dayNumber(d) % items.length];
}

function fnv1a(str: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  // finalizador do murmur3: espalha os bits para dias consecutivos não escolherem sempre a mesma
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Música do dia estável: vence a de menor hash de (id, dia), então incluir outra música não embaralha as demais. */
export function songOfDay<T extends { id: string }>(songs: readonly T[], d: Date): T | undefined {
  const day = dayNumber(d);
  let best: T | undefined;
  let bestHash = Infinity;
  for (const s of songs) {
    const h = fnv1a(`${s.id}:${day}`);
    if (h < bestHash || (h === bestHash && best !== undefined && s.id < best.id)) {
      best = s;
      bestHash = h;
    }
  }
  return best;
}

/** A tônica anda de 5 em 5 semitons: passa pelas 12 sem cair em vizinhas em dias seguidos. */
const TONIC_STEP = 5;

/**
 * Riff do dia: nível fácil, afinação padrão, igual para todo mundo. Tônica e escala andam juntas,
 * então dias seguidos nunca repetem o riff, e as 60 combinações saem antes de a primeira voltar.
 */
export function riffOfDay(d: Date): RiffOptions {
  // o resto da divisão segura a semente na faixa mesmo com o relógio do aparelho errado
  const seed = (((dayNumber(d) % MAX_SEED) + MAX_SEED) % MAX_SEED) + 1;
  return {
    ...DEFAULT_RIFF,
    level: 'facil',
    tuning: 'padrao',
    tonic: ROOTS[(seed * TONIC_STEP) % ROOTS.length]!.note,
    scale: RIFF_SCALES[seed % RIFF_SCALES.length]!,
    seed,
  };
}

/**
 * Música no tom do acorde do dia (mesma nota e mesmo modo), na afinação padrão e sem capotraste,
 * para tocar depois dele. `songs`: só as verificadas. As de fora da playlist só entram se não
 * houver nenhuma dela. `undefined` se nenhuma serve.
 */
export function songForChord<T extends PanelSong>(songs: readonly T[], symbol: string, d: Date): T | undefined {
  const chord = parseChordSymbol(symbol);
  if (!chord) return undefined;
  const inKey = songs.filter((s) => {
    const key = parseChordSymbol(s.key);
    return (
      key?.quality === chord.quality &&
      toPitchClass(key.root) === toPitchClass(chord.root) &&
      s.tuning === 'padrao' &&
      s.capo === 0
    );
  });
  const mine = inKey.filter((s) => s.fromPlaylist);
  const pool = mine.length > 0 ? mine : inKey;
  // conta as voltas do acorde, e não os dias: ele só aparece a cada 8, e `dia % 2` daria sempre a mesma
  const turn = Math.floor(dayNumber(d) / DAY_CHORDS.length);
  return pool[Math.abs(turn) % pool.length];
}

export type NextStep =
  | {
      kind: 'next';
      level: number;
      levelName: string;
      done: number;
      total: number;
      track: TrackId;
      trackLabel: string;
      criterionText: string;
      path: string;
    }
  | { kind: 'done' };

export function nextTrailStep(levels: readonly PanelLevel[], p: Progress): NextStep {
  const ordered = [...levels].sort((a, b) => a.level - b.level);
  for (const lv of ordered) {
    const done = lv.tracks.filter((t) => isCriterionDone(t.criterion, p)).length;
    const pending = TRACK_IDS.map((id) => lv.tracks.find((t) => t.track === id)).find(
      (t) => t !== undefined && !isCriterionDone(t.criterion, p),
    );
    if (!pending) continue;
    return {
      kind: 'next',
      level: lv.level,
      levelName: lv.name || (LEVEL_NAMES[lv.level] ?? ''),
      done,
      total: lv.tracks.length,
      track: pending.track,
      trackLabel: TRACK_LABELS[pending.track],
      criterionText: pending.criterion.text,
      path: levelPath(lv.level),
    };
  }
  return { kind: 'done' };
}

const SAFE_PATH = /^\/[a-z0-9\-/]*\/$/;

/**
 * Para onde o cartão "Continuar" leva: a última página visitada. Se ela é um nível já cumprido,
 * leva ao próximo em aberto DEPOIS dele. Sem página salva, ao primeiro em aberto, se não for o 0.
 */
export function continueTarget(
  p: Progress,
  levels: readonly PanelLevel[] = [],
): { path: string; title: string } | null {
  const nextIn = (from: readonly PanelLevel[]) => {
    const step = nextTrailStep(from, p);
    return step.kind === 'next' && step.level > 0
      ? { path: step.path, title: `Nível ${step.level}: ${step.levelName}` }
      : null;
  };
  const v = p.lastVisited;
  if (!v || typeof v.path !== 'string' || !SAFE_PATH.test(v.path) || v.path.includes('//')) return nextIn(levels);
  const page = { path: v.path, title: v.title };
  const visited = levels.find((l) => levelPath(l.level) === v.path);
  if (!visited || !visited.tracks.every((t) => isCriterionDone(t.criterion, p))) return page;
  // só para a frente: quem pulou um nível não volta a ele por aqui
  return nextIn(levels.filter((l) => l.level > visited.level)) ?? page;
}
