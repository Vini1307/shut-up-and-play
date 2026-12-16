import type { Progress } from '../stores/progress';

/**
 * Critério de um nível. Espelha `levelSchema` (src/content/schemas.ts) sem importar Zod,
 * porque este arquivo vai para o bundle do cliente.
 */
export type Criterion =
  | {
      id: string;
      text: string;
      kind: 'execucao';
      bpm?: number | undefined;
      tools?: { label: string; tool: string }[] | undefined;
    }
  | { id: string; text: string; kind: 'quiz'; minScore: number; rounds: number; questions: number };

/** Dias distintos de prática exigidos para um critério de execução. */
export const EXEC_DAYS_REQUIRED = 2;

/** Níveis com página. Os de `LEVEL_NAMES` que não estão aqui saem como "Em breve" em /trilha/. */
export const PUBLISHED_LEVELS = [0, 1, 2, 3, 4, 5, 6, 7] as const;

export const TRACK_IDS = ['acordes-ritmo', 'riffs-solo', 'teoria', 'ouvido'] as const;
export type TrackId = (typeof TRACK_IDS)[number];

export const TRACK_LABELS: Record<TrackId, string> = {
  'acordes-ritmo': 'Acordes & Ritmo',
  'riffs-solo': 'Riffs & Solo',
  teoria: 'Teoria',
  ouvido: 'Ouvido',
};

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DD` no fuso local. */
export function localDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Quantidade de dias distintos (pelos 10 primeiros caracteres). */
export function distinctDays(dates: readonly string[]): number {
  return new Set(dates.map((s) => s.slice(0, 10))).size;
}

export function isMarkedToday(p: Progress, id: string, now: Date): boolean {
  const today = localDay(now);
  return (p.criteria[id] ?? []).some((s) => s.slice(0, 10) === today);
}

export function markToday(p: Progress, id: string, now: Date): Progress {
  if (isMarkedToday(p, id, now)) return p;
  return { ...p, criteria: { ...p.criteria, [id]: [...(p.criteria[id] ?? []), localDay(now)] } };
}

export function unmarkToday(p: Progress, id: string, now: Date): Progress {
  const today = localDay(now);
  const list = p.criteria[id];
  if (!list) return p;
  const { [id]: _removed, ...rest } = p.criteria;
  const kept = list.filter((s) => s.slice(0, 10) !== today);
  return { ...p, criteria: kept.length ? { ...rest, [id]: kept } : rest };
}

export function recordQuizRound(p: Progress, id: string, score: number): Progress {
  if (!Number.isFinite(score) || score < 0 || score > 1) {
    throw new RangeError(`score fora de [0, 1]: ${score}`);
  }
  return { ...p, quizzes: { ...p.quizzes, [id]: [...(p.quizzes[id] ?? []), score] } };
}

/** Existe uma janela de `rounds` notas consecutivas, todas `>= minScore`. */
export function isQuizPassed(scores: readonly number[], minScore: number, rounds: number): boolean {
  let streak = 0;
  for (const s of scores) {
    streak = s >= minScore ? streak + 1 : 0;
    if (streak >= rounds) return true;
  }
  return false;
}

export function isCriterionDone(c: Criterion, p: Progress): boolean {
  return c.kind === 'execucao'
    ? distinctDays(p.criteria[c.id] ?? []) >= EXEC_DAYS_REQUIRED
    : isQuizPassed(p.quizzes[c.id] ?? [], c.minScore, c.rounds);
}

export function levelDoneCount(criteria: readonly Criterion[], p: Progress): number {
  return criteria.filter((c) => isCriterionDone(c, p)).length;
}

export function withLastVisited(p: Progress, path: string, title: string, now: Date): Progress {
  return { ...p, lastVisited: { path, title, at: now.toISOString() } };
}
