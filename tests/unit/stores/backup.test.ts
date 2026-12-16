// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackup } from '../../../src/lib/backup';
import { $progress, type Progress } from '../../../src/stores/progress';
import { $settings, $theme, DEFAULT_SETTINGS, type ThemeId } from '../../../src/stores/settings';
import { $training } from '../../../src/stores/training';
import { watchStorage } from '../fixtures/storage';
import { currentBackup, restoreBackup } from '../../../src/stores/backup';

const mine: Progress = { criteria: { a: ['2026-12-01'] }, quizzes: { q: [1] } };
const file = createBackup(
  {
    theme: 'seafoam' as ThemeId,
    settings: { ...DEFAULT_SETTINGS, leftHanded: true },
    progress: { criteria: { b: ['2026-12-02'] }, quizzes: {} },
    training: { session: null, history: [{ date: '2026-12-02', minutes: 15, blocks: ['ouvido'] }], bpm: { x: 90 } },
  },
  new Date(),
);
const saved = () => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]));

beforeEach(() => {
  $theme.set('sunburst');
  $settings.set({ ...DEFAULT_SETTINGS });
  $training.set({ session: null, history: [], bpm: {} });
  $progress.set(mine);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('restoreBackup', () => {
  it('grava as 4 chaves e atualiza os stores', () => {
    expect(restoreBackup(file)).toBe(true);
    expect(saved()).toEqual({
      'sup:theme': 'seafoam',
      'sup:settings:v1': JSON.stringify(file.settings),
      'sup:progress:v1': JSON.stringify(file.progress),
      'sup:training:v1': JSON.stringify(file.training),
    });
    expect(currentBackup(new Date(file.exportedAt))).toEqual(file);
  });

  it.each([1, 2, 3, 4])('armazenamento cheio na %sª gravação: tudo volta ao que era', (failAt) => {
    localStorage.removeItem('sup:theme');
    const before = saved();
    watchStorage((nth) => nth === failAt);
    expect(restoreBackup(file)).toBe(false);
    vi.unstubAllGlobals();
    expect(saved()).toEqual(before);
    expect($progress.get()).toBe(mine);
    expect($theme.get()).toBe('sunburst');
  });

  it('armazenamento bloqueado: não restaura e os stores ficam', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(restoreBackup(file)).toBe(false);
    expect($progress.get()).toBe(mine);
  });
});
