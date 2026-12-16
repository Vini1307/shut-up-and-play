import { act, cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TrailDone } from '../../../src/components/trail/TrailDone';
import { PUBLISHED_LEVELS, TRACK_IDS } from '../../../src/lib/trailProgress';
import { $progress } from '../../../src/stores/progress';
import { progressUpTo, trainingLevels } from '../fixtures/trainingLevels';

const criteria = trainingLevels.flatMap((l) => TRACK_IDS.map((t) => l.criteria[t]));
const upTo = (n: number) => progressUpTo({ 'acordes-ritmo': n, 'riffs-solo': n, teoria: n, ouvido: n });
const show = () => render(<TrailDone criteria={criteria} levels={PUBLISHED_LEVELS.length} />);

beforeEach(() => $progress.set({ criteria: {}, quizzes: {} }));
afterEach(cleanup);

describe('TrailDone', () => {
  it('não mostra nada enquanto falta critério', () => {
    for (const p of [{ criteria: {}, quizzes: {} }, upTo(4), { ...upTo(7), quizzes: upTo(6).quizzes }]) {
      $progress.set(p);
      expect(show().container.textContent).toBe('');
      expect(screen.queryByRole('region')).toBeNull();
      cleanup();
    }
  });

  it('trilha completa: parabéns, com links para o treino e as músicas', () => {
    $progress.set(upTo(7));
    show();
    // quem já chega com tudo cumprido não ouve o aviso
    expect(screen.getByRole('status').textContent).toBe('');
    const done = screen.getByRole('region', { name: 'Trilha completa' });
    expect(done.textContent).toContain('Você concluiu os 8 níveis da trilha.');
    expect(within(done).getByRole('link', { name: 'Treino de hoje' }).getAttribute('href')).toMatch(/\/treino\/$/);
    expect(within(done).getByRole('link', { name: 'Músicas' }).getAttribute('href')).toMatch(/\/musicas\/$/);
  });

  it('cumprir o último critério com a página aberta avisa o leitor de tela', () => {
    $progress.set({ ...upTo(7), quizzes: upTo(6).quizzes });
    show();
    act(() => $progress.set(upTo(7)));
    expect(screen.getByRole('status').textContent).toContain('Você concluiu os 8 níveis da trilha.');
    expect(screen.getByRole('region', { name: 'Trilha completa' })).toBeTruthy();
  });
});
