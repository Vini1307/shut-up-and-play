// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { watchStorage } from '../fixtures/storage';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('ações de progresso', () => {
  it('markCriterionToday grava em sup:progress:v1', async () => {
    const m = await import('../../../src/stores/progress');
    m.markCriterionToday('n0-x');
    expect(JSON.parse(localStorage.getItem('sup:progress:v1')!).criteria['n0-x']).toHaveLength(1);
    m.unmarkCriterionToday('n0-x');
    expect('n0-x' in m.$progress.get().criteria).toBe(false);
  });

  it('saveQuizRound e visit gravam', async () => {
    const m = await import('../../../src/stores/progress');
    m.saveQuizRound('q', 0.8);
    m.visit('/trilha', 'Trilha');
    const saved = JSON.parse(localStorage.getItem('sup:progress:v1')!);
    expect(saved.quizzes.q).toEqual([0.8]);
    expect(saved.lastVisited).toMatchObject({ path: '/trilha', title: 'Trilha' });
  });

  it('com setItem lançando, a ação não lança e o estado muda', async () => {
    const m = await import('../../../src/stores/progress');
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceeded');
      },
    });
    expect(() => m.markCriterionToday('n0-x')).not.toThrow();
    expect(m.$progress.get().criteria['n0-x']).toHaveLength(1);
  });

  it('parseProgress descarta lixo', async () => {
    const { parseProgress } = await import('../../../src/stores/progress');
    expect(parseProgress('{lixo').criteria).toEqual({});
    expect(parseProgress({ criteria: { a: [1] } }).criteria).toEqual({});
  });

  it('um item estragado não leva junto o resto do progresso', async () => {
    localStorage.setItem(
      'sup:progress:v1',
      JSON.stringify({
        criteria: { bom: ['2026-12-01'], misto: ['2026-12-01', 7, '2026-12-02'], ruim: [null], texto: 'x', vazio: [] },
        quizzes: { bom: [1, 0.9], misto: [1, 'dez', 0.8], ruim: ['1'], objeto: {} },
      }),
    );
    const m = await import('../../../src/stores/progress');
    expect(m.$progress.get()).toEqual({
      criteria: { bom: ['2026-12-01'], misto: ['2026-12-01', '2026-12-02'], vazio: [] },
      quizzes: { bom: [1, 0.9], misto: [1, 0.8] },
    });
    // a próxima marcação grava por cima do que foi lido: o que era bom tem de continuar lá
    m.saveQuizRound('bom', 1);
    const saved = JSON.parse(localStorage.getItem('sup:progress:v1')!);
    expect(saved.quizzes).toEqual({ bom: [1, 0.9, 1], misto: [1, 0.8] });
    expect(saved.criteria.bom).toEqual(['2026-12-01']);
  });

  it('relê quando outra aba grava, sem gravar de volta, e a próxima ação grava normalmente', async () => {
    const m = await import('../../../src/stores/progress');
    m.saveQuizRound('a', 0.5);
    localStorage.setItem('sup:progress:v1', JSON.stringify({ criteria: {}, quizzes: { a: [0.5], b: [1] } }));
    const setItem = watchStorage();
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:progress:v1' }));
    expect(m.$progress.get().quizzes).toEqual({ a: [0.5], b: [1] });
    expect(setItem).not.toHaveBeenCalled();
    m.saveQuizRound('a', 0.6);
    expect(JSON.parse(localStorage.getItem('sup:progress:v1')!).quizzes).toEqual({ a: [0.5, 0.6], b: [1] });
  });
});
