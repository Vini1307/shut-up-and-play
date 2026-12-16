// O que a página do diário mostra: datas, séries de BPM, escalas do gráfico e a lista de dias. Puro.
import type { Diary } from './diary';
import type { BlockKind, HistoryEntry, TrainingLevel } from './training';

/** O que a página precisa de um exercício: vai para o cliente no lugar dos níveis inteiros. */
export interface DiaryDrill {
  id: string;
  goal: string;
  level: number;
  /** BPM que o critério do nível pede deste exercício. */
  target?: number;
}

export function diaryDrills(
  levels: readonly Pick<TrainingLevel, 'level' | 'warmup' | 'chords' | 'technique'>[],
): DiaryDrill[] {
  return levels.flatMap(({ level, warmup, chords, technique }) =>
    [...warmup, ...chords, ...technique].map(({ id, goal, targetBpm }) => ({
      id,
      goal,
      level,
      ...(targetBpm !== undefined ? { target: targetBpm } : {}),
    })),
  );
}

// ---------- datas (`YYYY-MM-DD` no fuso local) ----------
const DAY_MS = 86_400_000;
const pad = (n: number) => String(n).padStart(2, '0');

/** Número do dia na linha do tempo: a conta é em UTC só para não ter horário de verão. */
export const dayNumberOf = (day: string): number => Date.parse(`${day}T00:00:00Z`) / DAY_MS;

function dayFromNumber(n: number): string {
  const d = new Date(n * DAY_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

// a data já é a do dia local: formatar em UTC a devolve como está, em qualquer fuso
const SHORT = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const WITH_YEAR = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** `16 de dez.`, ou `31 de dez. de 2025` se não é do ano de `today`. */
export function formatDay(day: string, today: string): string {
  return (day.slice(0, 4) === today.slice(0, 4) ? SHORT : WITH_YEAR).format(new Date(`${day}T00:00:00Z`));
}

// ---------- séries ----------
export interface Point {
  date: string;
  bpm: number;
}

export interface Series {
  id: string;
  name: string;
  /** Falta num exercício que saiu do conteúdo. */
  level?: number;
  target?: number;
  /** Do mais antigo ao mais novo; pelo menos um. */
  points: Point[];
}

/** Nome de cada exercício do diário. O que saiu do conteúdo é "Exercício antigo", numerado se há mais de um. */
function namer(diary: Diary, drills: readonly DiaryDrill[]) {
  const known = new Map(drills.map((d) => [d.id, d]));
  const gone = [...new Set(diary.bpm.map((p) => p.drillId))].filter((id) => !known.has(id));
  return (id: string): Omit<Series, 'points'> => {
    const drill = known.get(id);
    if (!drill) return { id, name: gone.length > 1 ? `Exercício antigo ${gone.indexOf(id) + 1}` : 'Exercício antigo' };
    const { goal: name, level, target } = drill;
    return { id, name, level, ...(target !== undefined ? { target } : {}) };
  };
}

/** Uma série por exercício com pontos, do treinado mais recentemente ao mais antigo. */
export function bpmSeries(diary: Diary, drills: readonly DiaryDrill[]): Series[] {
  const points = new Map<string, Point[]>();
  for (const { date, drillId, bpm } of diary.bpm) {
    const list = points.get(drillId) ?? [];
    list.push({ date, bpm });
    // sai e entra de novo: a ordem do mapa fica a do último ponto de cada um
    points.delete(drillId);
    points.set(drillId, list);
  }
  const name = namer(diary, drills);
  return [...points].reverse().map(([id, list]) => ({ ...name(id), points: list }));
}

/** O gráfico numa frase. */
export function bpmSummary(points: readonly Point[]): string {
  const first = points[0]!.bpm;
  const last = points.at(-1)!.bpm;
  const n = points.length;
  if (n === 1) return `${first} BPM em 1 dia.`;
  if (points.every((p) => p.bpm === first)) return `${first} BPM nos ${n} dias.`;
  const max = points.reduce((m, p) => Math.max(m, p.bpm), 0);
  const top = max > first && max > last ? ` O maior foi ${max} BPM.` : '';
  return first === last
    ? `Começou e está em ${first} BPM, em ${n} dias.${top}`
    : `De ${first} a ${last} BPM em ${n} dias.${top}`;
}

// ---------- gráfico ----------
/** Menos que isso, uma diferença de 2 BPM ocuparia o gráfico inteiro. */
const MIN_SPAN = 20;
const STEPS = [10, 20, 50] as const;

/** Os números do eixo de BPM: redondos, no máximo 6, com todos os valores entre o primeiro e o último. */
export function bpmScale(values: readonly number[]): number[] {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const step = STEPS.find((s) => Math.ceil(hi / s) - Math.floor(lo / s) <= 5) ?? 50;
  let from = Math.floor(lo / step) * step;
  let to = Math.ceil(hi / step) * step;
  while (to - from < MIN_SPAN) {
    if (lo - from <= to - hi) from -= step;
    else to += step;
  }
  return Array.from({ length: (to - from) / step + 1 }, (_, i) => from + i * step);
}

/** Datas do eixo: a primeira, a última e, se couber, outras espaçadas por igual no tempo. */
export function dateTicks(first: number, last: number, max: number): string[] {
  const n = Math.max(2, Math.min(max, last - first + 1));
  return Array.from({ length: n }, (_, i) => dayFromNumber(Math.round(first + (i * (last - first)) / (n - 1))));
}

/** Mais que isso sem o exercício é um buraco: ligar os pontos inventaria um progresso. */
const GAP_DAYS = 14;

/** Corta a série nos buracos: cada trecho é uma linha. */
export function splitAtGaps(points: readonly Point[]): Point[][] {
  const runs: Point[][] = [];
  for (const p of points) {
    const run = runs.at(-1);
    if (run && dayNumberOf(p.date) - dayNumberOf(run.at(-1)!.date) <= GAP_DAYS) run.push(p);
    else runs.push([p]);
  }
  return runs;
}

/** Índice do dia mais perto de `day`. */
export function nearestIndex(days: readonly number[], day: number): number {
  return days.reduce((best, d, i) => (Math.abs(d - day) < Math.abs(days[best]! - day) ? i : best), 0);
}

// ---------- lista de dias ----------
export interface DiaryDay {
  date: string;
  /** 0 se o dia só tem BPM ou nota. */
  minutes: number;
  blocks: BlockKind[];
  bpm: { id: string; name: string; level?: number; bpm: number }[];
  note?: string;
}

/** Todo dia com treino, BPM ou nota, do mais novo ao mais antigo. */
export function diaryDays(
  history: readonly HistoryEntry[],
  diary: Diary,
  drills: readonly DiaryDrill[],
): DiaryDay[] {
  const name = namer(diary, drills);
  const days = new Map<string, DiaryDay>();
  const day = (date: string): DiaryDay => {
    const found = days.get(date) ?? { date, minutes: 0, blocks: [], bpm: [] };
    days.set(date, found);
    return found;
  };
  for (const h of history) Object.assign(day(h.date), { minutes: h.minutes, blocks: h.blocks });
  for (const p of diary.bpm) {
    const { target: _target, ...drill } = name(p.drillId);
    day(p.date).bpm.push({ ...drill, bpm: p.bpm });
  }
  for (const [date, note] of Object.entries(diary.notes)) day(date).note = note;
  return [...days.values()].sort((a, b) => b.date.localeCompare(a.date));
}
