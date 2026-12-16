import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playChords, playNotes } from '../../../src/audio/engine';
import { exclusiveSignal } from '../../../src/audio/exclusive';
import { QuizRunner } from '../../../src/components/quiz/QuizRunner';
import type { QuizQuestion } from '../../../src/quiz/types';

vi.mock('../../../src/audio/engine', () => ({
  playChords: vi.fn(),
  playNotes: vi.fn(),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const question = (n: number): QuizQuestion => ({
  id: `q${n}`,
  prompt: `Som ${n}`,
  options: [
    { value: 'a', label: 'A' },
    { value: 'b', label: 'B' },
  ],
  answer: 'a',
  audio: { midis: [60 + n], mode: 'sequence' },
  optionAudio: { a: { midis: [60 + n], mode: 'sequence' }, b: { midis: [70 + n], mode: 'sequence' } },
  explanation: 'É A.',
});
const build = () => [question(1), question(2)];

/** Sinal de cada pedido ao motor, na ordem. */
let signals: AbortSignal[] = [];
const silenced = () => signals.map((s) => s.aborted);

beforeEach(() => {
  signals = [];
  for (const play of [playNotes, playChords]) {
    vi.mocked(play).mockReset().mockImplementation(async () => {
      signals.push(exclusiveSignal()!);
      return { ok: true };
    });
  }
});
afterEach(cleanup);

const click = (name: string | RegExp) =>
  act(async () => fireEvent.click(screen.getByRole('button', { name })));

describe('QuizRunner: um som de cada vez', () => {
  it('cada som novo cala o anterior, e o fim da rodada cala o último', async () => {
    render(<QuizRunner build={build} />);
    await click('Começar rodada');
    expect(silenced()).toEqual([false]);
    await click('B');
    expect(silenced()).toEqual([false]); // responder não corta o som
    await click(/^Ouvir a sua resposta/);
    expect(silenced()).toEqual([true, false]);
    await click(/^Ouvir a certa/);
    expect(silenced()).toEqual([true, true, false]);
    await click('Próxima');
    expect(silenced()).toEqual([true, true, true, false]);
    await click('Ouvir de novo');
    await click('A');
    expect(silenced()).toEqual([true, true, true, true, false]);
    await click('Ver resultado');
    expect(silenced()).toEqual([true, true, true, true, true]);
  });

  it('"Recomeçar" e desmontar calam', async () => {
    const { unmount } = render(<QuizRunner build={build} />);
    await click('Começar rodada');
    await click('Recomeçar');
    expect(silenced()).toEqual([true, false]);
    unmount();
    expect(silenced()).toEqual([true, true]);
  });

  it('remontar (trocar de opção) cala, também o som que ainda carrega', async () => {
    vi.mocked(playNotes).mockImplementationOnce(() => {
      signals.push(exclusiveSignal()!);
      return new Promise(() => {});
    });
    const { rerender } = render(<QuizRunner key="1" build={build} />);
    await click('Começar rodada');
    expect(silenced()).toEqual([false]);
    rerender(<QuizRunner key="2" build={build} />);
    expect(silenced()).toEqual([true]);
  });

  it('um quiz na mesma página cala o som do outro, mas sair de um não cala o do outro', async () => {
    const first = render(<QuizRunner build={build} />);
    await click('Começar rodada');
    render(<QuizRunner build={build} />);
    await click('Começar rodada');
    expect(silenced()).toEqual([true, false]);
    first.unmount();
    expect(silenced()).toEqual([true, false]);
  });
});

describe('QuizRunner: sequência de acordes', () => {
  const chords = (root: number) => ({
    chords: [
      [root, root + 7, root + 16],
      [root + 5, root + 12, root + 21],
    ],
    mode: 'chords' as const,
    gapMs: 1200,
  });
  const withChords: QuizQuestion = {
    ...question(1),
    audio: chords(45),
    optionAudio: { a: chords(45), b: chords(47) },
  };

  it('toca por playChords, e "Próxima" no meio cala os acordes que faltam', async () => {
    render(<QuizRunner build={() => [withChords, question(2)]} />);
    await click('Começar rodada');
    expect(vi.mocked(playChords).mock.calls).toEqual([[chords(45).chords, { gapMs: 1200 }]]);
    expect(playNotes).not.toHaveBeenCalled();
    await click('A');
    expect(silenced()).toEqual([false]);
    await click('Próxima');
    expect(silenced()).toEqual([true, false]);
    expect(playNotes).toHaveBeenCalledWith([62], 'sequence');
    expect(playChords).toHaveBeenCalledTimes(1);
  });

  it('errou: compara as duas sequências', async () => {
    render(<QuizRunner build={() => [withChords]} />);
    await click('Começar rodada');
    await click('B');
    await click(/^Ouvir a sua resposta/);
    expect(vi.mocked(playChords).mock.lastCall).toEqual([chords(47).chords, { gapMs: 1200 }]);
    await click(/^Ouvir a certa/);
    expect(vi.mocked(playChords).mock.lastCall).toEqual([chords(45).chords, { gapMs: 1200 }]);
  });

  it('acordes agrupados com um som que ainda carrega são pedidos de novo antes de liberar', async () => {
    let release!: (r: { ok: true }) => void;
    const pending = new Promise<{ ok: true }>((r) => (release = r));
    vi.mocked(playNotes).mockReturnValueOnce(pending);
    vi.mocked(playChords).mockReturnValueOnce(pending);
    const rounds = [[question(1)], [withChords]];
    render(<QuizRunner build={() => rounds.shift()!} />);
    await click('Começar rodada');
    await click('Recomeçar');
    expect(playChords).toHaveBeenCalledTimes(1);
    await act(async () => release({ ok: true }));
    expect(playChords).toHaveBeenCalledTimes(2);
  });
});
