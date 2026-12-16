import { atom } from 'nanostores';
import {
  BLOCK_KINDS,
  isSessionCurrent,
  MAX_BPM,
  MIN_BPM,
  MINUTES,
  pause,
  withSession,
  type Block,
  type BlockKind,
  type HistoryEntry,
  type Minutes,
  type Session,
  type TrainingLevel,
} from '../lib/training';
import { isRecord, onKeyChange, readJSON, writeJSON } from './persist';

const TRAINING_KEY = 'sup:training:v1';

export interface Training {
  session: Session | null;
  /** Uma entrada por dia, do mais antigo ao mais novo. */
  history: HistoryEntry[];
  /** Último BPM de cada exercício, pelo id. */
  bpm: Record<string, number>;
}

export const DEFAULT_TRAINING: Training = { session: null, history: [], bpm: {} };

const isAmount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isOptionalString = (v: unknown): v is string | undefined => v === undefined || typeof v === 'string';
const isKind = (v: unknown): v is BlockKind => (BLOCK_KINDS as readonly unknown[]).includes(v);
const isKinds = (v: unknown): v is BlockKind[] => Array.isArray(v) && v.every(isKind);
const isBpm = (v: unknown): v is number => isAmount(v) && v >= MIN_BPM && v <= MAX_BPM;

/** `YYYY-MM-DD` de um dia que existe. */
function isDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

function parseBlock(v: unknown): Block | null {
  if (!isRecord(v)) return null;
  const { kind, seconds, level, drillId, songId, quizId } = v;
  if (!isKind(kind) || !isAmount(seconds) || seconds === 0 || !isAmount(level)) return null;
  if (!isOptionalString(drillId) || !isOptionalString(songId) || !isOptionalString(quizId)) return null;
  return {
    kind,
    seconds,
    level,
    ...(drillId !== undefined ? { drillId } : {}),
    ...(songId !== undefined ? { songId } : {}),
    ...(quizId !== undefined ? { quizId } : {}),
  };
}

/** A sessão vale inteira ou não vale; volta sempre pausada. */
function parseSession(v: unknown): Session | null {
  if (!isRecord(v) || !Array.isArray(v['blocks'])) return null;
  const blocks = v['blocks'].map(parseBlock).filter((b) => b !== null);
  const { minutes, index, elapsedMs, trainedMs, done, startedAt } = v;
  if (blocks.length !== v['blocks'].length || !(MINUTES as readonly unknown[]).includes(minutes)) return null;
  const block = isAmount(index) ? blocks[index] : undefined;
  if (!isAmount(index) || !block || !isAmount(elapsedMs) || !isAmount(trainedMs) || !isKinds(done)) return null;
  const elapsed = Math.min(elapsedMs, block.seconds * 1000);
  // sessão salva sem `playedMs`: só se sabe o tempo do bloco atual
  const playedMs = v['playedMs'] ?? blocks.map((_, i) => (i === index ? elapsed : 0));
  if (!Array.isArray(playedMs) || playedMs.length !== blocks.length || !playedMs.every(isAmount)) return null;
  if (typeof startedAt !== 'string' || Number.isNaN(Date.parse(startedAt))) return null;
  return {
    minutes: minutes as Minutes,
    blocks,
    index,
    elapsedMs: elapsed,
    runningSince: null,
    trainedMs,
    playedMs,
    done,
    startedAt,
  };
}

function parseEntry(v: unknown): HistoryEntry | null {
  if (!isRecord(v)) return null;
  const { date, minutes, blocks } = v;
  return isDay(date) && isAmount(minutes) && isKinds(blocks) ? { date, minutes, blocks } : null;
}

/**
 * Valida o treino salvo campo a campo. No histórico e no BPM, só o item inválido sai. Se o
 * conteúdo da sessão ainda existe, quem confere é `resumeSession`.
 */
export function parseTraining(raw: unknown): Training {
  if (!isRecord(raw)) return DEFAULT_TRAINING;
  const { session, history, bpm } = raw;
  return {
    session: parseSession(session),
    history: Array.isArray(history) ? history.map(parseEntry).filter((h) => h !== null) : [],
    bpm: isRecord(bpm)
      ? Object.fromEntries(Object.entries(bpm).filter((e): e is [string, number] => isBpm(e[1])))
      : {},
  };
}

const readTraining = () => readJSON(TRAINING_KEY, parseTraining, DEFAULT_TRAINING);

export const $training = atom<Training>(readTraining());

/** Valor que acaba de ser relido do armazenamento: já está gravado, não se grava de volta. */
let reread: Training | null = null;

$training.listen((v) => {
  if (v !== reread) writeJSON(TRAINING_KEY, v);
});

onKeyChange(TRAINING_KEY, () => {
  reread = readTraining();
  $training.set(reread);
  reread = null;
});

/** Acerta o relógio até `now`; andando, continua andando. */
function settle(session: Session, now: number): Session {
  return session.runningSince === null ? session : { ...pause(session, now), runningSince: now };
}

/**
 * Salva a sessão com o relógio acertado até `now`: se a página fechar, ela volta deste ponto.
 * Andando, continua andando na memória.
 */
export function saveSession(session: Session, now = Date.now()): void {
  $training.set({ ...$training.get(), session: settle(session, now) });
}

/** Guarda o BPM do exercício, entre 30 e 250. A sessão vai junto na gravação, com o relógio acertado. */
export function saveBpm(drillId: string, bpm: number, now = Date.now()): void {
  const t = $training.get();
  $training.set({
    ...t,
    session: t.session && settle(t.session, now),
    bpm: { ...t.bpm, [drillId]: Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm))) },
  });
}

/** Fecha o treino: o que foi feito entra no histórico do dia, e a sessão sai. */
export function finishSession(now = Date.now()): void {
  const t = $training.get();
  if (!t.session) return;
  $training.set({ ...t, session: null, history: withSession(t.history, pause(t.session, now), new Date(now)) });
}

/** Apaga a sessão sem gravar no histórico. */
export function discardSession(): void {
  $training.set({ ...$training.get(), session: null });
}

/**
 * A sessão salva, se ainda serve. A de outro dia, ou com conteúdo que não existe mais, é fechada:
 * o que já foi treinado entra no histórico do dia dela.
 */
export function resumeSession(levels: readonly TrainingLevel[], now = Date.now()): Session | null {
  const { session } = $training.get();
  if (session && !isSessionCurrent(session, levels, new Date(now))) finishSession(now);
  return $training.get().session;
}
