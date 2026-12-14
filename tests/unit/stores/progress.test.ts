// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
});
