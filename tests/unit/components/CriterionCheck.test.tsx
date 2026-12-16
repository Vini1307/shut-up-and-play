import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CriterionCheck } from '../../../src/components/trail/CriterionCheck';
import { LevelProgress } from '../../../src/components/trail/LevelProgress';
import { TabSnippet } from '../../../src/components/trail/TabSnippet';
import { url } from '../../../src/lib/url';
import { localDay, type Criterion } from '../../../src/lib/trailProgress';
import { $progress } from '../../../src/stores/progress';

vi.mock('../../../src/audio/engine', () => ({
  playNotes: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const exec: Criterion = { id: 'n0-acordes', text: 'Troque Em ↔ G', kind: 'execucao', bpm: 60 };
const quiz: Criterion = {
  id: 'n0-teoria',
  text: 'Quiz',
  kind: 'quiz',
  minScore: 0.9,
  rounds: 2,
  questions: 10,
};

beforeEach(() => {
  localStorage.clear();
  $progress.set({ criteria: {}, quizzes: {} });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const button = () => screen.getByRole('button', { name: 'Consegui hoje' });

describe('CriterionCheck (execução)', () => {
  it('com tools, mostra os links das ferramentas no lugar do metrônomo padrão', () => {
    render(
      <CriterionCheck
        criterion={{
          ...exec,
          bpm: 80,
          tools: [
            { label: 'Metrônomo em shuffle a 80 BPM', tool: 'metronomo?bpm=80&sub=2&swing=67' },
            { label: 'Acordes de Lá', tool: 'acordes/la/5' },
          ],
        }}
      />,
    );
    expect(screen.getByRole('link', { name: 'Metrônomo em shuffle a 80 BPM' }).getAttribute('href')).toBe(
      url('/metronomo/?bpm=80&sub=2&swing=67'),
    );
    expect(screen.getByRole('link', { name: 'Acordes de Lá' }).getAttribute('href')).toBe(url('/acordes/la/5/'));
    expect(screen.queryByRole('link', { name: /Abrir metrônomo/ })).toBeNull();
  });

  it('sem tools, o link padrão do metrônomo continua', () => {
    render(<CriterionCheck criterion={exec} />);
    expect(screen.getByRole('link', { name: 'Abrir metrônomo a 60 BPM' }).getAttribute('href')).toBe(
      url('/metronomo/?bpm=60'),
    );
  });

  it('clicar marca hoje e clicar de novo desmarca', async () => {
    render(<CriterionCheck criterion={exec} />);
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Dias cumpridos: 0 de 2')).toBeTruthy();
    await act(async () => fireEvent.click(button()));
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Dias cumpridos: 1 de 2')).toBeTruthy();
    expect($progress.get().criteria[exec.id]).toEqual([localDay(new Date())]);
    await act(async () => fireEvent.click(button()));
    expect(button().getAttribute('aria-pressed')).toBe('false');
    expect(screen.getByText('Dias cumpridos: 0 de 2')).toBeTruthy();
    expect(screen.queryByText('Cumprido ✓')).toBeNull();
  });

  it('outro dia + hoje mostra Cumprido ✓', () => {
    $progress.set({ criteria: { [exec.id]: ['2026-01-01', localDay(new Date())] }, quizzes: {} });
    render(<CriterionCheck criterion={exec} />);
    expect(screen.getByText('Dias cumpridos: 2 de 2')).toBeTruthy();
    expect(screen.getByText('Cumprido ✓')).toBeTruthy();
    expect(button().getAttribute('aria-pressed')).toBe('true');
  });

  it('com setItem lançando, clicar continua funcionando', async () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    });
    render(<CriterionCheck criterion={exec} />);
    await act(async () => fireEvent.click(button()));
    expect(button().getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Dias cumpridos: 1 de 2')).toBeTruthy();
  });

  it('mostra o link do metrônomo com o BPM e a regra dos 2 dias', () => {
    render(<CriterionCheck criterion={exec} />);
    const link = screen.getByRole('link', { name: 'Abrir metrônomo a 60 BPM' });
    expect(link.getAttribute('href')).toBe('/shut-up-and-play/metronomo/?bpm=60');
    expect(
      screen.getByText('Vale quando você consegue em 2 dias diferentes: assim não passa por sorte.'),
    ).toBeTruthy();
  });

  it('sem bpm, não há link de metrônomo', () => {
    render(<CriterionCheck criterion={{ id: 'x', text: 't', kind: 'execucao' }} />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});

describe('CriterionCheck (quiz)', () => {
  it('renderiza o Quiz', () => {
    render(<CriterionCheck criterion={quiz} />);
    expect(screen.getByRole('button', { name: 'Começar rodada' })).toBeTruthy();
    expect(screen.getByText('Rodadas seguidas com ≥ 90%: 0 de 2')).toBeTruthy();
  });
});

describe('LevelProgress', () => {
  it('conta os critérios cumpridos', () => {
    const today = localDay(new Date());
    $progress.set({
      criteria: { [exec.id]: ['2026-01-01', today] },
      quizzes: { [quiz.id]: [0.5, 1, 0.9] },
    });
    const criteria: Criterion[] = [
      exec,
      quiz,
      { id: 'c', text: 'c', kind: 'execucao' },
      { id: 'd', text: 'd', kind: 'execucao' },
    ];
    render(<LevelProgress criteria={criteria} />);
    expect(screen.getByText('2 de 4 critérios cumpridos')).toBeTruthy();
    const bar = screen.getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('2');
    expect(bar.getAttribute('aria-valuemax')).toBe('4');
  });
  it('com visitPath, grava a última visita ao montar', () => {
    $progress.set({ criteria: {}, quizzes: {} });
    render(<LevelProgress criteria={[exec]} visitPath="/trilha/1/" visitTitle="Nível 1: Primeiros acordes e riffs" />);
    expect($progress.get().lastVisited).toMatchObject({
      path: '/trilha/1/',
      title: 'Nível 1: Primeiros acordes e riffs',
    });
  });

  it('sem visitPath, não grava visita', () => {
    $progress.set({ criteria: {}, quizzes: {} });
    render(<LevelProgress criteria={[exec]} />);
    expect($progress.get().lastVisited).toBeUndefined();
  });
});

describe('TabSnippet', () => {
  it('6 linhas e B G D A E, com a casa na linha da corda', () => {
    const { container } = render(<TabSnippet string={3} fret={7} />);
    const tab = screen.getByLabelText('Tab: corda 3, casa 7');
    const lines = tab.textContent!.trim().split('\n');
    expect(lines.map((l) => l[0])).toEqual(['e', 'B', 'G', 'D', 'A', 'E']);
    expect(lines[2]).toContain('7');
    expect(lines.filter((l) => /\d/.test(l))).toHaveLength(1);
    expect(container.querySelector('pre')).toBeTruthy();
  });
});
