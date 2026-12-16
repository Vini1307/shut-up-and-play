// O diário de treino: um BPM por exercício por dia e uma nota por dia. Sem DOM nem store.
import { isRecord } from '../stores/persist';
import { MAX_BPM, MIN_BPM } from './training';

export interface BpmPoint {
  /** `YYYY-MM-DD` no fuso local. */
  date: string;
  drillId: string;
  bpm: number;
}

export interface Diary {
  /** Do dia mais antigo ao mais novo. */
  bpm: BpmPoint[];
  /** Data → nota, em texto puro. */
  notes: Record<string, string>;
}

export const DIARY_KEY = 'sup:diary:v1';
/** Dias com pontos, e dias com nota: os mais antigos saem (o mesmo teto do histórico de treino). */
export const DIARY_DAYS = 400;
/** Tamanho máximo de uma nota, em unidades de texto (`.length`). */
export const NOTE_MAX = 500;
const DRILL_ID_MAX = 100;

export const EMPTY_DIARY: Diary = { bpm: [], notes: {} };

/** `YYYY-MM-DD` de um dia que existe. */
export function isDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

/** Corta em `NOTE_MAX` sem partir um caractere, um emoji composto ou uma letra com acento solta. */
function clip(text: string): string {
  if (text.length <= NOTE_MAX) return text;
  const parts: Iterable<string> =
    typeof Intl !== 'undefined' && 'Segmenter' in Intl
      ? Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (s) => s.segment)
      : Array.from(text);
  let out = '';
  for (const part of parts) {
    if (out.length + part.length > NOTE_MAX) break;
    out += part;
  }
  return out;
}

const cleanNote = (text: string): string => clip(text.trim()).trimEnd();

const isPoint = (v: unknown): v is { date: string; drillId: string; bpm: number } =>
  isRecord(v) &&
  isDay(v['date']) &&
  typeof v['drillId'] === 'string' &&
  v['drillId'] !== '' &&
  v['drillId'].length <= DRILL_ID_MAX &&
  typeof v['bpm'] === 'number' &&
  Number.isFinite(v['bpm']) &&
  Math.round(v['bpm']) >= MIN_BPM &&
  Math.round(v['bpm']) <= MAX_BPM;

/** Um ponto por dia e exercício (vale o último), em ordem de data, só os `DIARY_DAYS` dias mais novos. */
function normalizePoints(points: readonly BpmPoint[]): BpmPoint[] {
  const last = new Map<string, BpmPoint>();
  for (const p of points) {
    // a chave sai de duas partes sem separador ambíguo: a data tem tamanho fixo
    const key = `${p.date}${p.drillId}`;
    last.set(key, p);
  }
  const sorted = [...last.values()].sort((a, b) => a.date.localeCompare(b.date));
  const days = [...new Set(sorted.map((p) => p.date))];
  if (days.length <= DIARY_DAYS) return sorted;
  const oldest = days[days.length - DIARY_DAYS]!;
  return sorted.filter((p) => p.date >= oldest);
}

function normalizeNotes(entries: readonly (readonly [string, string])[]): Record<string, string> {
  const kept = entries
    .map(([date, text]) => [date, cleanNote(text)] as const)
    .filter(([, text]) => text !== '')
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-DIARY_DAYS);
  // fromEntries define chaves próprias: nada chega ao protótipo
  return Object.fromEntries(kept);
}

/** Valida o diário salvo campo a campo: o que está ruim cai fora, sem perder o resto. */
export function parseDiary(v: unknown): Diary {
  if (!isRecord(v)) return { bpm: [], notes: {} };
  const { bpm, notes } = v;
  return {
    bpm: Array.isArray(bpm)
      ? normalizePoints(
          bpm
            .filter(isPoint)
            .map((p) => ({ date: p.date, drillId: p.drillId, bpm: Math.round(p.bpm) })),
        )
      : [],
    notes: isRecord(notes)
      ? normalizeNotes(Object.entries(notes).filter((e): e is [string, string] => isDay(e[0]) && typeof e[1] === 'string'))
      : {},
  };
}

/** Troca o ponto do mesmo dia e exercício, ou acrescenta. */
export function recordBpm(d: Diary, p: BpmPoint): Diary {
  return { ...d, bpm: normalizePoints([...d.bpm, p]) };
}

/** Texto vazio apaga a nota do dia. Data que não existe não muda nada. */
export function setNote(d: Diary, date: string, text: string): Diary {
  if (!isDay(date)) return d;
  const rest = Object.entries(d.notes).filter(([k]) => k !== date);
  return { ...d, notes: normalizeNotes([...rest, [date, text]]) };
}

/** Os pontos de um exercício, em ordem de data. */
export function seriesFor(d: Diary, drillId: string): { date: string; bpm: number }[] {
  return d.bpm.filter((p) => p.drillId === drillId).map(({ date, bpm }) => ({ date, bpm }));
}

/** Dias com pelo menos um ponto de BPM. */
export function bpmDays(d: Diary): number {
  return new Set(d.bpm.map((p) => p.date)).size;
}

export const hasBpmPoint = (d: Diary, p: BpmPoint): boolean =>
  d.bpm.some((q) => q.date === p.date && q.drillId === p.drillId && q.bpm === p.bpm);
