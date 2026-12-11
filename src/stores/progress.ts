import { atom } from 'nanostores';
import { isRecord, readJSON, writeJSON } from './persist';

const PROGRESS_KEY = 'sup:progress:v1';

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

/** Registro cujos valores são todos arrays de `T`; qualquer item inválido descarta o registro. */
function recordOfArrays<T>(v: unknown, isItem: (x: unknown) => x is T): Record<string, T[]> {
  if (!isRecord(v)) return {};
  const out: Record<string, T[]> = {};
  for (const [k, list] of Object.entries(v)) {
    if (!Array.isArray(list) || !list.every(isItem)) return {};
    out[k] = list;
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
 * Valida o progresso salvo campo a campo: cada campo inválido cai no seu padrão;
 * algo que não é objeto vira o padrão inteiro.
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

export const $progress = atom<Progress>(readJSON(PROGRESS_KEY, parseProgress, DEFAULT_PROGRESS));

$progress.listen((v) => writeJSON(PROGRESS_KEY, v));
