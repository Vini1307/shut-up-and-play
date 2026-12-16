import { createBackup, type Backup } from '../lib/backup';
import { writeAll } from './persist';
import { $progress, PROGRESS_KEY } from './progress';
import { $settings, $theme, SETTINGS_KEY, THEME_KEY } from './settings';
import { $training, TRAINING_KEY } from './training';

export function currentBackup(now: Date): Backup {
  return createBackup(
    { theme: $theme.get(), settings: $settings.get(), progress: $progress.get(), training: $training.get() },
    now,
  );
}

/**
 * Troca tudo o que está salvo pelo arquivo, inclusive um treino em andamento. Grava antes de
 * mexer nos stores: se o armazenamento falhar, nada muda e devolve `false`.
 */
export function restoreBackup({ theme, settings, progress, training }: Backup): boolean {
  const saved = writeAll([
    [PROGRESS_KEY, JSON.stringify(progress)],
    [TRAINING_KEY, JSON.stringify(training)],
    [SETTINGS_KEY, JSON.stringify(settings)],
    [THEME_KEY, theme],
  ]);
  if (!saved) return false;
  $progress.set(progress);
  $training.set(training);
  $settings.set(settings);
  $theme.set(theme);
  return true;
}
