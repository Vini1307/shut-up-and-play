// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackup } from '../../../src/lib/backup';
import { $progress, type Progress } from '../../../src/stores/progress';
import { $settings, $theme, DEFAULT_SETTINGS, type ThemeId } from '../../../src/stores/settings';
import { $diary } from '../../../src/stores/diary';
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
const myDiary = { bpm: [{ date: '2026-12-01', drillId: 'a', bpm: 60 }], notes: { '2026-12-01': 'minha' } };
const fileDiary = { bpm: [{ date: '2026-12-02', drillId: 'x', bpm: 90 }], notes: {} };
const saved = () => Object.fromEntries(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]));

beforeEach(() => {
  $theme.set('sunburst');
  $settings.set({ ...DEFAULT_SETTINGS });
  $training.set({ session: null, history: [], bpm: {} });
  $progress.set(mine);
  $diary.set(myDiary);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe('restoreBackup', () => {
  it('grava as 4 chaves, deixa o diário como estava e atualiza os stores', () => {
    expect(restoreBackup(file)).toBe(true);
    expect(saved()).toEqual({
      'sup:diary:v1': JSON.stringify(myDiary),
      'sup:theme': 'seafoam',
      'sup:settings:v1': JSON.stringify(file.settings),
      'sup:progress:v1': JSON.stringify(file.progress),
      'sup:training:v1': JSON.stringify(file.training),
    });
    expect(currentBackup(new Date(file.exportedAt))).toEqual({ ...file, diary: myDiary });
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

describe('diário na restauração', () => {
  it('currentBackup leva o diário do navegador', () => {
    expect(currentBackup(new Date()).diary).toEqual(myDiary);
  });

  it('arquivo sem diário: o diário daqui fica, na memória e no armazenamento', () => {
    localStorage.setItem('sup:diary:v1', JSON.stringify(myDiary));
    expect(restoreBackup(file)).toBe(true);
    expect($diary.get()).toEqual(myDiary);
    expect(JSON.parse(localStorage.getItem('sup:diary:v1')!)).toEqual(myDiary);
  });

  it('arquivo com diário: troca tudo junto, e volta igual', () => {
    const withDiary = { ...file, diary: fileDiary };
    expect(restoreBackup(withDiary)).toBe(true);
    expect($diary.get()).toEqual(fileDiary);
    expect(Object.keys(saved())).toContain('sup:diary:v1');
    expect(currentBackup(new Date(file.exportedAt))).toEqual(withDiary);
  });

  it.each([1, 2, 3, 4, 5])('armazenamento cheio na %sª gravação: o diário também volta ao que era', (failAt) => {
    localStorage.removeItem('sup:theme');
    localStorage.setItem('sup:diary:v1', JSON.stringify(myDiary));
    const before = saved();
    watchStorage((nth) => nth === failAt);
    expect(restoreBackup({ ...file, diary: fileDiary })).toBe(false);
    vi.unstubAllGlobals();
    expect(saved()).toEqual(before);
    expect($diary.get()).toBe(myDiary);
  });
});
