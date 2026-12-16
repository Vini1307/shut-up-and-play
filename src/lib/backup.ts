// O arquivo de progresso: monta, confere e resume. Sem DOM; quem grava é `stores/backup.ts`.
import { isRecord, oneOf } from '../stores/persist';
import { parseProgress, type Progress } from '../stores/progress';
import { parseSettings, THEME_IDS, type Settings, type ThemeId } from '../stores/settings';
import { parseTraining, type Training } from '../stores/training';
import { bpmDays, parseDiary, type Diary } from './diary';
import { localDay } from './trailProgress';

const APP = 'shut-up-and-play';
const VERSION = 1;

export interface Backup {
  app: typeof APP;
  version: typeof VERSION;
  /** Data ISO; vazia se o arquivo trouxer uma inválida. */
  exportedAt: string;
  theme: ThemeId;
  settings: Settings;
  progress: Progress;
  /** Sempre sem sessão: o treino em andamento não entra no arquivo. */
  training: Training;
  /** Falta em arquivo antigo, ou cujo `diary` era de tipo errado: aí o diário do navegador fica. */
  diary?: Diary;
}

export type BackupError = 'not-json' | 'not-ours' | 'newer';

export function createBackup(
  { theme, settings, progress, training, diary }: Pick<Backup, 'theme' | 'settings' | 'progress' | 'training' | 'diary'>,
  now: Date,
): Backup {
  return {
    app: APP,
    version: VERSION,
    exportedAt: now.toISOString(),
    theme,
    settings,
    progress,
    training: { ...training, session: null },
    ...(diary ? { diary } : {}),
  };
}

export function backupFileName(now: Date): string {
  return `${APP}-${localDay(now)}.json`;
}

/**
 * Confere o texto de um arquivo. As partes principais têm de existir: sem isso, os `parse*`
 * cairiam no padrão e um arquivo quebrado passaria por progresso vazio. Dentro delas, campo
 * inválido cai no padrão.
 */
export function readBackup(text: string): { ok: true; backup: Backup } | { ok: false; reason: BackupError } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'not-json' };
  }
  if (!isRecord(raw) || raw['app'] !== APP) return { ok: false, reason: 'not-ours' };
  const { version, exportedAt, theme, settings, progress, training, diary } = raw;
  if (Number.isInteger(version) && (version as number) > VERSION) return { ok: false, reason: 'newer' };
  const whole =
    version === VERSION &&
    isRecord(settings) &&
    isRecord(progress) &&
    isRecord(progress['criteria']) &&
    isRecord(progress['quizzes']) &&
    isRecord(training) &&
    Array.isArray(training['history']) &&
    isRecord(training['bpm']);
  if (!whole) return { ok: false, reason: 'not-ours' };
  return {
    ok: true,
    backup: {
      app: APP,
      version: VERSION,
      exportedAt: typeof exportedAt === 'string' && !Number.isNaN(Date.parse(exportedAt)) ? exportedAt : '',
      theme: oneOf(theme, THEME_IDS, 'sg-cherry'),
      settings: parseSettings(settings),
      progress: parseProgress(progress),
      training: { ...parseTraining(training), session: null },
      ...(isRecord(diary) ? { diary: parseDiary(diary) } : {}),
    },
  };
}

export interface BackupSummary {
  /** Critérios com pelo menos um dia marcado. */
  criteria: number;
  quizRounds: number;
  trainingDays: number;
  /** Só quando o arquivo (ou o navegador) tem diário. */
  diary?: { bpmDays: number; notes: number };
}

export function backupSummary({
  progress,
  training,
  diary,
}: Pick<Backup, 'progress' | 'training' | 'diary'>): BackupSummary {
  return {
    criteria: Object.values(progress.criteria).filter((days) => days.length > 0).length,
    quizRounds: Object.values(progress.quizzes).reduce((sum, scores) => sum + scores.length, 0),
    trainingDays: new Set(training.history.map((h) => h.date)).size,
    ...(diary ? { diary: { bpmDays: bpmDays(diary), notes: Object.keys(diary.notes).length } } : {}),
  };
}
