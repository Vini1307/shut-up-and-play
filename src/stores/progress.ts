import { atom } from 'nanostores';
import { isRecord, readJSON, syncStore, writeJSON } from './persist';
import { markToday, recordQuizRound, unmarkToday, withLastVisited } from '../lib/trailProgress';

export const PROGRESS_KEY = 'sup:progress:v1';

export interface LastVisited {
  path: string;
  title: string;
  at: string;
}

export interface Progress {
  criteria: Record<string, string[]>;
  quizzes: Record<string, number[]>;
  lastVisited?: LastVisited;
}

export const DEFAULT_PROGRESS: Progress = { criteria: {}, quizzes: {} };

/** Registro de arrays de `T`. Só sai o que é inválido: o item, ou a entrada em que nada se salva. */
function recordOfArrays<T>(v: unknown, isItem: (x: unknown) => x is T): Record<string, T[]> {
  if (!isRecord(v)) return {};
  const out: Record<string, T[]> = {};
  for (const [k, list] of Object.entries(v)) {
    if (!Array.isArray(list)) continue;
    const kept = list.filter(isItem);
    if (kept.length > 0 || list.length === 0) out[k] = kept;
  }
  return out;
}

const isString = (x: unknown): x is string => typeof x === 'string';
const isNumber = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

function parseLastVisited(v: unknown): LastVisited | undefined {
  if (!isRecord(v)) return undefined;
  const { path, title, at } = v;
  return isString(path) && isString(title) && isString(at) ? { path, title, at } : undefined;
}

/**
 * Valida o progresso salvo campo a campo: cada campo inválido cai no seu padrão, e dentro dos
 * registros só o item inválido sai; algo que não é objeto vira o padrão inteiro.
 */
export function parseProgress(raw: unknown): Progress {
  if (!isRecord(raw)) return { criteria: {}, quizzes: {} };
  const lastVisited = parseLastVisited(raw['lastVisited']);
  return {
    criteria: recordOfArrays(raw['criteria'], isString),
    quizzes: recordOfArrays(raw['quizzes'], isNumber),
    ...(lastVisited ? { lastVisited } : {}),
  };
}

const readProgress = () => readJSON(PROGRESS_KEY, parseProgress, DEFAULT_PROGRESS);

export const $progress = atom<Progress>(readProgress());

syncStore($progress, PROGRESS_KEY, readProgress, writeJSON);

export function markCriterionToday(id: string): void {
  $progress.set(markToday($progress.get(), id, new Date()));
}

export function unmarkCriterionToday(id: string): void {
  $progress.set(unmarkToday($progress.get(), id, new Date()));
}

export function saveQuizRound(id: string, score: number): void {
  $progress.set(recordQuizRound($progress.get(), id, score));
}

export function visit(path: string, title: string): void {
  $progress.set(withLastVisited($progress.get(), path, title, new Date()));
}
