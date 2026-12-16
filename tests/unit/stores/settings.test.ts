// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchStorage } from '../fixtures/storage';
import type { Settings } from '../../../src/stores/settings';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const DEFAULTS: Settings = {
  leftHanded: false,
  reducedMotion: 'system',
  fontScale: 1,
  accidentals: 'auto',
  labelMode: 'dedos',
  tuning: 'padrao',
  a4: 440,
  iosNoticeDismissed: false,
};

describe('stores', () => {
  it('sem nada salvo usa os padrões e não grava nada', async () => {
    const { $settings, $theme, isFirstVisit } = await import('../../../src/stores/settings');
    expect($theme.get()).toBe('sg-cherry');
    expect($settings.get()).toEqual(DEFAULTS);
    expect(localStorage.length).toBe(0);
    expect(isFirstVisit()).toBe(true);
  });

  it('JSON corrompido em sup:settings:v1 usa os padrões', async () => {
    localStorage.setItem('sup:settings:v1', '{nope');
    const { $settings } = await import('../../../src/stores/settings');
    expect($settings.get()).toEqual(DEFAULTS);
  });

  it('configurações parciais completam com padrões por campo', async () => {
    localStorage.setItem('sup:settings:v1', '{"leftHanded":true,"fontScale":7}');
    const { $settings } = await import('../../../src/stores/settings');
    expect($settings.get()).toEqual({ ...DEFAULTS, leftHanded: true });
  });

  it('tema inválido cai em sg-cherry; válido é lido cru', async () => {
    localStorage.setItem('sup:theme', 'nope');
    let m = await import('../../../src/stores/settings');
    expect(m.$theme.get()).toBe('sg-cherry');
    vi.resetModules();
    localStorage.setItem('sup:theme', 'seafoam');
    m = await import('../../../src/stores/settings');
    expect(m.$theme.get()).toBe('seafoam');
  });

  it('localStorage que lança exceção: padrões e sem erro', async () => {
    const boom = () => {
      throw new Error('SecurityError');
    };
    vi.stubGlobal('localStorage', {
      getItem: boom,
      setItem: boom,
      key: boom,
      get length(): number {
        return boom();
      },
    });
    const m = await import('../../../src/stores/settings');
    const p = await import('../../../src/stores/progress');
    expect(m.$settings.get()).toEqual(DEFAULTS);
    expect(m.$theme.get()).toBe('sg-cherry');
    expect(p.$progress.get()).toEqual({ criteria: {}, quizzes: {} });
    expect(() => m.$settings.set({ ...DEFAULTS, leftHanded: true })).not.toThrow();
    expect(() => m.$theme.set('seafoam')).not.toThrow();
    expect(m.isFirstVisit()).toBe(true);
  });

  it('$settings.set grava em sup:settings:v1', async () => {
    const { $settings } = await import('../../../src/stores/settings');
    $settings.set({ ...DEFAULTS, leftHanded: true });
    expect(JSON.parse(localStorage.getItem('sup:settings:v1')!).leftHanded).toBe(true);
  });

  it('relê tema e ajustes de outra aba sem gravar de volta, e a próxima mudança parte deles', async () => {
    const m = await import('../../../src/stores/settings');
    m.$settings.set({ ...DEFAULTS });
    localStorage.setItem('sup:theme', 'seafoam');
    localStorage.setItem('sup:settings:v1', JSON.stringify({ ...DEFAULTS, leftHanded: true }));
    const setItem = watchStorage();
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:theme' }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:settings:v1' }));
    expect(m.$theme.get()).toBe('seafoam');
    expect(m.$settings.get().leftHanded).toBe(true);
    expect(setItem).not.toHaveBeenCalled();
    m.$settings.set({ ...m.$settings.get(), fontScale: 1.25 });
    expect(JSON.parse(localStorage.getItem('sup:settings:v1')!)).toEqual({ ...DEFAULTS, leftHanded: true, fontScale: 1.25 });
  });

  it('isFirstVisit vira false depois de mudar o tema', async () => {
    const { $theme, isFirstVisit } = await import('../../../src/stores/settings');
    expect(isFirstVisit()).toBe(true);
    $theme.set('sunburst');
    expect(localStorage.getItem('sup:theme')).toBe('sunburst');
    expect(isFirstVisit()).toBe(false);
  });

  it('progresso: padrão, leitura e gravação', async () => {
    localStorage.setItem('sup:progress:v1', '{"criteria":{"c1":["2026-01-01"]}}');
    const { $progress } = await import('../../../src/stores/progress');
    expect($progress.get()).toEqual({ criteria: { c1: ['2026-01-01'] }, quizzes: {} });
    $progress.set({ criteria: {}, quizzes: { q: [1] } });
    expect(JSON.parse(localStorage.getItem('sup:progress:v1')!).quizzes).toEqual({ q: [1] });
  });

  it('parseSettings: não objeto vira padrões; cada campo inválido cai no seu padrão', async () => {
    const { parseSettings } = await import('../../../src/stores/settings');
    for (const raw of [null, 3, 'x', [], true]) expect(parseSettings(raw)).toEqual(DEFAULTS);
    expect(
      parseSettings({
        leftHanded: 'sim',
        reducedMotion: 'on',
        fontScale: 1.25,
        accidentals: 'sharp',
        labelMode: 'graus',
        tuning: 'drop-zz',
        iosNoticeDismissed: 1,
        extra: 1,
      }),
    ).toEqual({
      ...DEFAULTS,
      reducedMotion: 'on',
      fontScale: 1.25,
      accidentals: 'sharp',
      labelMode: 'graus',
    });
  });

  it('parseSettings: accidentals aceita auto/sharp/flat e cai em auto no resto', async () => {
    const { parseSettings } = await import('../../../src/stores/settings');
    expect(parseSettings({ accidentals: 'flat' }).accidentals).toBe('flat');
    expect(parseSettings({ accidentals: 'auto' }).accidentals).toBe('auto');
    expect(parseSettings({ accidentals: 'x' }).accidentals).toBe('auto');
  });

  it('parseSettings: afinação validada contra TUNING_IDS', async () => {
    const { parseSettings } = await import('../../../src/stores/settings');
    const { TUNING_IDS } = await import('../../../src/theory/tunings');
    for (const id of TUNING_IDS) expect(parseSettings({ tuning: id }).tuning).toBe(id);
    expect(parseSettings({ tuning: 'PADRAO' }).tuning).toBe('padrao');
  });

  it('parseSettings: a4 aceita só 432, 440, 442 e 444', async () => {
    const { parseSettings, DEFAULT_SETTINGS } = await import('../../../src/stores/settings');
    expect(DEFAULT_SETTINGS.a4).toBe(440);
    expect(parseSettings({ a4: 442 }).a4).toBe(442);
    expect(parseSettings({ a4: 450 }).a4).toBe(440);
    expect(parseSettings({ a4: '432' }).a4).toBe(440);
  });

  it('parseProgress: campos inválidos caem no padrão, lastVisited opcional', async () => {
    const { parseProgress } = await import('../../../src/stores/progress');
    expect(parseProgress('x')).toEqual({ criteria: {}, quizzes: {} });
    expect(parseProgress({ criteria: { a: [1] }, quizzes: { q: [1, 2] } })).toEqual({
      criteria: {},
      quizzes: { q: [1, 2] },
    });
    expect(parseProgress({ criteria: [], quizzes: { q: ['1'] }, lastVisited: { path: '/' } })).toEqual(
      { criteria: {}, quizzes: {} },
    );
    const lv = { path: '/trilha/0/', title: 'Nível 0', at: '2026-12-11' };
    expect(parseProgress({ lastVisited: lv })).toEqual({ criteria: {}, quizzes: {}, lastVisited: lv });
  });
});
