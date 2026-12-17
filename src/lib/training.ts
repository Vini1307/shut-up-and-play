// "Treino de hoje": monta os blocos a partir do progresso e conduz a sessão. Tudo puro: quem chama
// passa a hora e o conteúdo. Vai para o bundle do cliente, então nada de Zod nem de coleções aqui.
import { parseParams } from '../audio/metronome/params';
import type { Progress } from '../stores/progress';
import { dayNumber, songOfDay, type PanelSong } from './homePanel';
import { isCriterionDone, localDay, type Criterion, type TrackId } from './trailProgress';

/** Exercício de um nível. Espelha `drillSchema` (src/content/schemas.ts). */
export interface Drill {
  id: string;
  /** Curto e sem BPM: a tela mostra o BPM ao lado. */
  goal: string;
  how: string;
  /** Query do metrônomo, sem `?` e com `bpm` (`bpm=80&sub=2&swing=67`). Sem ela, não há metrônomo. */
  metronome?: string | undefined;
  /** BPM que o critério do nível pede deste mesmo exercício; a linha de meta do diário. */
  targetBpm?: number | undefined;
  tool?: { label: string; tool: string } | undefined;
  conceptId: string;
}

export interface TrainingSong extends Pick<PanelSong, 'id' | 'title' | 'artist' | 'path'> {
  /** Trecho a tocar. */
  section: string;
  /** Afinação da música, se não é a padrão; `path` sem base. */
  tuning?: { name: string; path: string };
}

export interface TrainingLevel {
  level: number;
  criteria: Record<TrackId, Criterion>;
  warmup: Drill[];
  chords: Drill[];
  technique: Drill[];
  songs: TrainingSong[];
}

export const BLOCK_KINDS = ['aquecimento', 'acordes', 'tecnica', 'musica', 'ouvido', 'fechamento'] as const;
export type BlockKind = (typeof BLOCK_KINDS)[number];

/** Só ids: os textos vêm do conteúdo atual, mesmo numa sessão salva. */
export interface Block {
  kind: BlockKind;
  seconds: number;
  level: number;
  drillId?: string;
  songId?: string;
  quizId?: string;
}

export const MINUTES = [15, 30, 60] as const;
export type Minutes = (typeof MINUTES)[number];

/** Um dia de treino. */
export interface HistoryEntry {
  /** `YYYY-MM-DD` no fuso local. */
  date: string;
  minutes: number;
  blocks: BlockKind[];
}

/** Primeiro nível com o critério da trilha em aberto; com todos cumpridos, o último. */
export function currentLevel(levels: readonly TrainingLevel[], track: TrackId, progress: Progress): number {
  const ordered = [...levels].sort((a, b) => a.level - b.level);
  const open = ordered.find((l) => !isCriterionDone(l.criteria[track], progress));
  return (open ?? ordered.at(-1))?.level ?? 0;
}

/** Último dia em que o tipo de bloco aparece; `''` (mais antigo que tudo) se nunca. */
function lastDay(history: readonly HistoryEntry[], kind: BlockKind): string {
  return history.reduce((last, h) => (h.blocks.includes(kind) && h.date > last ? h.date : last), '');
}

/**
 * Rodízio: um exercício por dia de treino com aquele tipo de bloco. Conta o histórico, não o
 * calendário: quem treina dia sim, dia não, com 2 exercícios, cairia sempre no mesmo.
 */
function pickDrill(drills: readonly Drill[], history: readonly HistoryEntry[], kind: BlockKind): Drill | undefined {
  const days = history.filter((h) => h.blocks.includes(kind)).length;
  return drills[days % drills.length];
}

/** Música do dia no nível ou, se ele não tem nenhuma, no anterior mais próximo que tenha. */
function pickSong(levels: readonly TrainingLevel[], level: number, now: Date): { level: number; songId: string } | null {
  const source = levels
    .filter((l) => l.level <= level && l.songs.length > 0)
    .sort((a, b) => b.level - a.level)[0];
  const song = source && songOfDay(source.songs, now);
  return song ? { level: source.level, songId: song.id } : null;
}

/** Minutos de cada bloco. No de 15, técnica e música disputam os mesmos 5 minutos. */
const PLAN: Record<Minutes, Record<BlockKind, number>> = {
  15: { aquecimento: 3, acordes: 5, tecnica: 5, musica: 5, ouvido: 2, fechamento: 0 },
  30: { aquecimento: 5, acordes: 8, tecnica: 7, musica: 7, ouvido: 3, fechamento: 0 },
  60: { aquecimento: 10, acordes: 10, tecnica: 10, musica: 15, ouvido: 10, fechamento: 5 },
};

export function buildBlocks(
  minutes: Minutes,
  levels: readonly TrainingLevel[],
  progress: Progress,
  history: readonly HistoryEntry[],
  now: Date,
): Block[] {
  const at = (track: TrackId) => {
    const n = currentLevel(levels, track, progress);
    return levels.find((l) => l.level === n)!;
  };
  const chords = at('acordes-ritmo');
  const riffs = at('riffs-solo');
  const ear = at('ouvido');
  const seconds = (kind: BlockKind) => PLAN[minutes][kind] * 60;
  const drillBlock = (kind: BlockKind, level: number, drill: Drill | undefined, time = seconds(kind)): Block => ({
    kind,
    seconds: time,
    level,
    ...(drill ? { drillId: drill.id } : {}),
  });

  const warmup = drillBlock('aquecimento', riffs.level, pickDrill(riffs.warmup, history, 'aquecimento'));
  const chordDrill = pickDrill(chords.chords, history, 'acordes');
  const chordBlock = drillBlock('acordes', chords.level, chordDrill);
  const techniqueBlock = drillBlock('tecnica', riffs.level, pickDrill(riffs.technique, history, 'tecnica'));
  const earBlock: Block = { kind: 'ouvido', seconds: seconds('ouvido'), level: ear.level, quizId: ear.criteria.ouvido.id };
  const song = pickSong(levels, chords.level, now);
  const songBlock: Block | null = song && { kind: 'musica', seconds: seconds('musica'), ...song };

  if (minutes === 15) {
    const technique = lastDay(history, 'tecnica');
    const music = lastDay(history, 'musica');
    const techniqueTurn = technique === music ? now.getDate() % 2 === 1 : technique < music;
    const third = songBlock && !techniqueTurn ? songBlock : techniqueBlock;
    return [warmup, chordBlock, third, earBlock];
  }

  // nível 0 não tem música: o tempo dela vira outro exercício de acordes
  const others = chords.chords.filter((d) => d !== chordDrill);
  return [
    warmup,
    { ...chordBlock, quizId: at('teoria').criteria.teoria.id },
    techniqueBlock,
    songBlock ?? drillBlock('acordes', chords.level, pickDrill(others, history, 'acordes') ?? chordDrill, seconds('musica')),
    earBlock,
    // o fechamento leva o nível de Acordes & Ritmo; o de Riffs & Solo pode ser outro
    ...(minutes === 60 ? [drillBlock('fechamento', chords.level, undefined)] : []),
  ];
}

/** Exercício do bloco no conteúdo atual; `undefined` se não há ou se saiu do nível. */
export function blockDrill(levels: readonly TrainingLevel[], block: Block): Drill | undefined {
  const l = levels.find((x) => x.level === block.level);
  return l && [...l.warmup, ...l.chords, ...l.technique].find((d) => d.id === block.drillId);
}

/** Música do bloco no conteúdo atual; `undefined` se não há ou se saiu do nível. */
export function blockSong(levels: readonly TrainingLevel[], block: Block): TrainingSong | undefined {
  return levels.find((l) => l.level === block.level)?.songs.find((s) => s.id === block.songId);
}

export const MIN_BPM = 30;
export const MAX_BPM = 250;
const clampBpm = (bpm: number) => Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));

/** 3 vezes limpas. */
export const bpmUp = (bpm: number): number => clampBpm(bpm + 4);
/** 2 erros seguidos, e o começo do aquecimento: 10% abaixo. */
export const bpmDown = (bpm: number): number => clampBpm(bpm * 0.9);

/**
 * BPM em que o bloco começa; `null` sem metrônomo. O salvo vale como está: os exercícios de
 * aquecimento só saem no aquecimento, então o BPM salvo deles já é de aquecimento.
 */
export function startBpm(drill: Drill, kind: BlockKind, savedBpm: number | undefined): number | null {
  if (drill.metronome === undefined) return null;
  if (savedBpm !== undefined) return clampBpm(savedBpm);
  const { bpm } = parseParams(drill.metronome).params;
  return kind === 'aquecimento' ? bpmDown(bpm) : clampBpm(bpm);
}

export interface Session {
  minutes: Minutes;
  blocks: Block[];
  index: number;
  /** Tempo rodado no bloco atual até `runningSince`. */
  elapsedMs: number;
  /** Desde quando o timer anda; `null` = pausada. */
  runningSince: number | null;
  /** Tempo rodado no treino até `runningSince`, com o do bloco atual. */
  trainedMs: number;
  /** Tempo rodado em cada bloco até `runningSince`, somando as visitas; mesma ordem de `blocks`. */
  playedMs: number[];
  /** Tipos de bloco que rodaram pelo menos metade da duração. */
  done: BlockKind[];
  /** ISO. */
  startedAt: string;
}

/** Sessão nova, já andando. */
export function newSession(minutes: Minutes, blocks: Block[], now: number): Session {
  return {
    minutes,
    blocks,
    index: 0,
    elapsedMs: 0,
    runningSince: now,
    trainedMs: 0,
    playedMs: blocks.map(() => 0),
    done: [],
    startedAt: new Date(now).toISOString(),
  };
}

const durationMs = (s: Session) => s.blocks[s.index]!.seconds * 1000;

/** Tempo rodado no bloco atual, no máximo a duração dele. */
export function blockElapsed(s: Session, now: number): number {
  const running = s.runningSince === null ? 0 : Math.max(0, now - s.runningSince);
  return Math.min(durationMs(s), s.elapsedMs + running);
}

/** No fim do tempo, o bloco espera a pessoa: ainda há um quiz a responder, ou o treino acabou. */
const waitsAtEnd = (s: Session) => s.blocks[s.index]!.quizId !== undefined || s.index === s.blocks.length - 1;

export function play(s: Session, now: number): Session {
  if (s.runningSince !== null || (waitsAtEnd(s) && s.elapsedMs >= durationMs(s))) return s;
  return { ...s, runningSince: now };
}

/** Para o relógio e acerta as contas: tempo do bloco, tempo treinado e blocos feitos. */
export function pause(s: Session, now: number): Session {
  if (s.runningSince === null) return s;
  const elapsedMs = blockElapsed(s, now);
  const { kind } = s.blocks[s.index]!;
  const added = elapsedMs - s.elapsedMs;
  const playedMs = s.playedMs.map((ms, i) => (i === s.index ? ms + added : ms));
  const isDone = playedMs[s.index]! >= durationMs(s) / 2 && !s.done.includes(kind);
  return {
    ...s,
    elapsedMs,
    runningSince: null,
    trainedMs: s.trainedMs + added,
    playedMs,
    done: isDone ? [...s.done, kind] : s.done,
  };
}

/**
 * Vai para um bloco, que começa do zero; segue andando ou pausada, como estava. Depois do último
 * não há para onde ir: só pausa.
 */
export function goTo(s: Session, index: number, now: number): Session {
  if (index >= s.blocks.length) return pause(s, now);
  return {
    ...pause(s, now),
    index: Math.max(0, index),
    elapsedMs: 0,
    runningSince: s.runningSince === null ? null : now,
  };
}

/**
 * Confere o relógio. Com o bloco no fim, avança um só, mesmo que a aba tenha dormido por muito
 * tempo; se o bloco espera a pessoa, pausa e avisa uma vez.
 */
export function tick(s: Session, now: number): { session: Session; event: 'advance' | 'time-up' | null } {
  if (s.runningSince === null || blockElapsed(s, now) < durationMs(s)) return { session: s, event: null };
  return waitsAtEnd(s)
    ? { session: pause(s, now), event: 'time-up' }
    : { session: goTo(s, s.index + 1, now), event: 'advance' };
}

/** Dias seguidos com treino, terminando hoje ou ontem. */
export function streak(history: readonly HistoryEntry[], now: Date): number {
  const days = new Set(history.map((h) => h.date));
  // meio-dia: somar dias não escorrega no horário de verão
  const cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!days.has(localDay(cursor))) cursor.setDate(cursor.getDate() - 1);
  let n = 0;
  while (days.has(localDay(cursor))) {
    n++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return n;
}

/** O histórico guarda os últimos 400 dias. */
const HISTORY_DAYS = 400;

const dayOf = (s: Session) => localDay(new Date(s.startedAt));

/** Histórico com a sessão (já pausada) somada ao dia em que ela começou; nada muda se nenhum bloco foi feito. */
export function withSession(history: readonly HistoryEntry[], s: Session, now: Date): HistoryEntry[] {
  if (s.done.length === 0) return [...history];
  const date = dayOf(s);
  const same = history.find((h) => h.date === date);
  const entry: HistoryEntry = {
    date,
    minutes: (same?.minutes ?? 0) + Math.round(s.trainedMs / 60_000),
    blocks: [...new Set([...(same?.blocks ?? []), ...s.done])],
  };
  const oldest = dayNumber(now) - HISTORY_DAYS;
  return [...history.filter((h) => h.date !== date), entry]
    .filter((h) => dayNumber(new Date(`${h.date}T12:00`)) > oldest)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** A sessão é de hoje, e todo exercício, música e quiz dela ainda existe. */
export function isSessionCurrent(s: Session, levels: readonly TrainingLevel[], now: Date): boolean {
  const quizIds = new Set(levels.flatMap((l) => Object.values(l.criteria).map((c) => c.id)));
  return (
    dayOf(s) === localDay(now) &&
    s.blocks.every(
      (b) =>
        (b.drillId === undefined || blockDrill(levels, b) !== undefined) &&
        (b.songId === undefined || blockSong(levels, b) !== undefined) &&
        (b.quizId === undefined || quizIds.has(b.quizId)),
    )
  );
}
