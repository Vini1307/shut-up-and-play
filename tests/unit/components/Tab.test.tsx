import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playSteps } from '../../../src/audio/engine';
import { TAB_AUDIO_FAILED_MESSAGE } from '../../../src/audio/messages';
import { TAB_SOUND_NOTE, Tab } from '../../../src/components/tab/Tab';
import { $tabPlaying } from '../../../src/stores/tabPlayback';
import { layoutTab, parseTab, tabToText } from '../../../src/tab';
import { getTuning } from '../../../src/theory';

vi.mock('../../../src/audio/engine', () => ({
  playSteps: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const SRC = '0.6{pm} 0.6{pm} 3.6 | 5.5{h} 7.5 (0.1 0.2){sd}';

/** Texto de cada linha da grade, juntando as células das colunas. */
function gridLines(container: HTMLElement): string[] {
  const grid = container.querySelector('[aria-hidden="true"]')!;
  const cols = Array.from(grid.children);
  const n = cols[0]!.children.length;
  return Array.from({ length: n }, (_, i) => cols.map((col) => col.children[i]!.textContent).join(''));
}

function activeCols(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('[data-col][data-active="true"]')).map(
    (el) => el.getAttribute('data-col')!,
  );
}

beforeEach(() => {
  document.documentElement.removeAttribute('data-reduced-motion');
  vi.mocked(playSteps).mockClear();
  $tabPlaying.set(null);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('Tab', () => {
  it('renderiza e|…E| com as mesmas células da versão em texto', () => {
    const { container } = render(<Tab src={SRC} caption="Palm mute na 6ª" />);
    const lines = gridLines(container);
    const text = tabToText(layoutTab(parseTab(SRC, 6), getTuning('padrao')!)).split('\n');
    expect(lines.map((l) => l.trimEnd())).toEqual(text);
    expect(lines.slice(-6).map((l) => l.slice(0, 2))).toEqual(['e|', 'B|', 'G|', 'D|', 'A|', 'E|']);
    expect(lines.at(-1)).toBe('E|-0-0-3-|--------|');
    expect(lines.at(-2)).toBe('A|-------|-5h-7---|');
    expect(container.querySelector('[data-col="0"]')!.lastElementChild!.textContent).toBe('0-');
  });

  it('região rolável com rótulo, grade escondida e legenda com BPM', () => {
    const { container } = render(<Tab src={SRC} caption="Palm mute na 6ª" bpm={90} />);
    const region = screen.getByRole('region', { name: 'Tab: Palm mute na 6ª' });
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.querySelector('[aria-hidden="true"]')).toBeTruthy();
    expect(container.querySelector('figcaption')!.textContent).toBe('Palm mute na 6ª · 90 BPM');
    expect(screen.getByText(TAB_SOUND_NOTE)).toBeTruthy();
  });

  it('com `note`, o texto abaixo do botão é o recebido, e não o da técnica', () => {
    render(<Tab src={SRC} caption="Escala" note="O som mostra as notas e o ritmo." />);
    expect(screen.getByText('O som mostra as notas e o ritmo.')).toBeTruthy();
    expect(screen.queryByText(TAB_SOUND_NOTE)).toBeNull();
  });

  it('afinação diferente da padrão aparece na legenda', () => {
    const { container } = render(<Tab src="0.6 2.6" tuning="drop-d" caption="Riff" />);
    expect(container.querySelector('figcaption')!.textContent).toBe('Riff · Afinação Drop D · 80 BPM');
  });

  it('o <details> tem uma linha por coluna com nota e fica fora da região', () => {
    const { container } = render(<Tab src={SRC} caption="x" />);
    const details = container.querySelector('details')!;
    expect(details.querySelector('summary')!.textContent).toBe('Ler a tab em texto');
    const items = within(details).getAllByRole('listitem');
    expect(items).toHaveLength(6);
    expect(items[0]!.textContent).toBe('Corda 6 solta (Mi), palm mute');
    expect(screen.getByRole('region').contains(details)).toBe(false);
  });

  it('renderiza no servidor', () => {
    const html = renderToString(<Tab src={SRC} caption="x" />);
    expect(html).toContain('data-col="0"');
    expect(html).toContain('Ler a tab em texto');
  });

  it('"Ouvir" toca com stepMs de 60000/bpm/subdivision e acende a coluna do passo', async () => {
    vi.useFakeTimers();
    const { container } = render(<Tab src={SRC} caption="x" bpm={100} subdivision={4} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ouvir/ })));
    const [steps, opts] = vi.mocked(playSteps).mock.calls[0]!;
    expect(opts.stepMs).toBe(150);
    expect(steps.map((s) => s.column)).toEqual([0, 1, 2, 4, 5, 6]);
    act(() => opts.onStep!(2));
    expect(activeCols(container)).toEqual(['2']);
    act(() => opts.onStep!(6));
    expect(activeCols(container)).toEqual(['6']);
    act(() => vi.advanceTimersByTime(149));
    expect(activeCols(container)).toEqual(['6']);
    act(() => vi.advanceTimersByTime(1));
    expect(activeCols(container)).toEqual([]);
    expect($tabPlaying.get()).toBeNull();
  });

  it('sem o último onStep (descartado pelo Tone), o destaque acaba em (passos + 1) × stepMs', async () => {
    vi.useFakeTimers();
    const { container } = render(<Tab src={SRC} caption="x" bpm={100} subdivision={4} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ouvir/ })));
    const opts = vi.mocked(playSteps).mock.calls[0]![1];
    act(() => opts.onStep!(1));
    expect($tabPlaying.get()).not.toBeNull();
    act(() => vi.advanceTimersByTime(7 * 150 - 1));
    expect(activeCols(container)).toEqual(['1']);
    act(() => vi.advanceTimersByTime(1));
    expect(activeCols(container)).toEqual([]);
    expect($tabPlaying.get()).toBeNull();
  });

  it('sem nenhum onStep (promessa de outra tab), a tab solta $tabPlaying no fim', async () => {
    vi.useFakeTimers();
    render(<Tab src={SRC} caption="x" bpm={100} subdivision={4} />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ouvir/ })));
    expect($tabPlaying.get()).not.toBeNull();
    act(() => vi.advanceTimersByTime(7 * 150));
    expect($tabPlaying.get()).toBeNull();
  });

  it('duas tabs: tocar a segunda apaga o destaque da primeira', async () => {
    render(
      <>
        <div data-testid="a">
          <Tab src={SRC} caption="A" />
        </div>
        <div data-testid="b">
          <Tab src={SRC} caption="B" />
        </div>
      </>,
    );
    const a = screen.getByTestId('a');
    const b = screen.getByTestId('b');
    await act(async () => fireEvent.click(within(a).getByRole('button', { name: /Ouvir/ })));
    const first = vi.mocked(playSteps).mock.calls[0]![1];
    act(() => first.onStep!(1));
    expect(activeCols(a)).toEqual(['1']);
    await act(async () => fireEvent.click(within(b).getByRole('button', { name: /Ouvir/ })));
    const second = vi.mocked(playSteps).mock.calls[1]![1];
    act(() => second.onStep!(0));
    expect(activeCols(a)).toEqual([]);
    expect(activeCols(b)).toEqual(['0']);
    act(() => first.onStep!(2)); // passo velho da primeira: ignorado
    expect(activeCols(a)).toEqual([]);
  });

  it('com animação reduzida, o som toca e nada fica ativo', async () => {
    document.documentElement.setAttribute('data-reduced-motion', 'true');
    const { container } = render(<Tab src={SRC} caption="x" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ouvir/ })));
    expect(playSteps).toHaveBeenCalledTimes(1);
    const opts = vi.mocked(playSteps).mock.calls[0]![1];
    act(() => opts.onStep?.(0));
    expect(activeCols(container)).toEqual([]);
  });

  it('falha do áudio mostra o aviso', async () => {
    vi.mocked(playSteps).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    render(<Tab src={SRC} caption="x" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /Ouvir/ })));
    expect(screen.getByRole('status').textContent).toBe(TAB_AUDIO_FAILED_MESSAGE);
  });

  it('tab inválida: lança em DEV; em produção mostra o texto cru', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Tab src="9.9" caption="x" />)).toThrow();
    vi.stubEnv('DEV', false);
    const { container } = render(<Tab src="9.9" caption="x" />);
    expect(container.querySelector('pre')!.textContent).toBe('9.9');
    expect(screen.getByRole('region', { name: 'Tab: x' })).toBe(container.querySelector('pre'));
    expect(container.querySelector('pre')!.getAttribute('tabindex')).toBe('0');
    vi.mocked(console.error).mockRestore();
  });
});
