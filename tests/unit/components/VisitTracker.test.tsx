import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { VisitTracker } from '../../../src/components/home/VisitTracker';
import { $progress } from '../../../src/stores/progress';

beforeEach(() => {
  localStorage.clear();
  $progress.set({ criteria: {}, quizzes: {} });
});
afterEach(cleanup);

it('grava lastVisited ao montar e renderiza vazio', () => {
  const { container } = render(<VisitTracker path="/musicas/x/" title="Uma música" />);
  expect(container.innerHTML).toBe('');
  expect($progress.get().lastVisited).toMatchObject({ path: '/musicas/x/', title: 'Uma música' });
});
