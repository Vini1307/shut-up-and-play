import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playSteps } from '../../../src/audio/engine';
import { TAB_AUDIO_FAILED_MESSAGE } from '../../../src/audio/messages';
import { TAB_SOUND_NOTE, Tab, type TabProps } from '../../../src/components/tab/Tab';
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

describe('Tab mais larga que a tela: a coluna acesa fica à vista', () => {
  const VIEW = 100;
  const COL = 30;
  const rect = (left: number, width: number) => ({ left, right: left + width, width }) as DOMRect;
  /** Dá tamanho à região (100 px) e às colunas (30 px cada), que o happy-dom não mede. */
  function sized(settle = (v: number) => v) {
    const { container } = render(<Tab src={SRC} caption="Larga" bpm={5} />);
    const box = screen.getByRole('region');
    let left = 0;
    const set = vi.fn((v: number) => {
      left = settle(Math.max(0, v));
    });
    Object.defineProperty(box, 'scrollLeft', { get: () => left, set });
    box.getBoundingClientRect = () => rect(0, VIEW);
    container.querySelectorAll<HTMLElement>('[data-col]').forEach((c, i) => {
      c.getBoundingClientRect = () => rect(i * COL - left, COL);
    });
    const scrolledTo = (v: number) => void (left = v);
    return { box, set, scrolledTo, dragTo: (v: number) => { left = v; fireEvent.scroll(box); } };
  }
  const listen = () => act(async () => void fireEvent.click(screen.getByRole('button', { name: /Ouvir/ })));
  const step = (c: number) => act(() => vi.mocked(playSteps).mock.calls.at(-1)![1].onStep!(c));

  it('só rola quando a coluna sai da vista, para a frente e de volta ao começo', async () => {
    const { box, set } = sized();
    await listen();
    step(0);
    step(2);
    expect(set).not.toHaveBeenCalled();
    step(4);
    expect(box.scrollLeft).toBe(95); // a coluna para a 1/4 da região
    step(5);
    expect(set).toHaveBeenCalledTimes(1);
    step(0);
    expect(box.scrollLeft).toBe(0);
  });

  it('com o dedo na tab, ou logo depois de rolar, quem manda é a pessoa', async () => {
    vi.useFakeTimers();
    const { box, set, dragTo } = sized();
    await listen();
    fireEvent.touchStart(box);
    act(() => vi.advanceTimersByTime(10_000));
    step(4);
    expect(set).not.toHaveBeenCalled();
    fireEvent.touchEnd(box);
    step(5);
    expect(set).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(2100));
    step(6);
    expect(set).toHaveBeenCalledTimes(1);
    dragTo(0); // roda do mouse, barra ou setas: só chega o `scroll`
    step(6);
    step(5);
    expect(set).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(2100));
    step(6);
    expect(set).toHaveBeenCalledTimes(2);
    // a rolagem feita pela tab também dispara `scroll`, e não conta como da pessoa
    fireEvent.scroll(box);
    step(0);
    expect(set).toHaveBeenCalledTimes(3);
  });

  it('rolou, e a coluna acende antes de o evento `scroll` chegar: a tab não puxa de volta', async () => {
    vi.useFakeTimers();
    const { box, set, scrolledTo } = sized();
    await listen();
    scrolledTo(120);
    step(0);
    expect(set).not.toHaveBeenCalled();
    fireEvent.scroll(box); // o evento atrasado
    step(1);
    expect(box.scrollLeft).toBe(120);
    // parada há 2 s, volta a acompanhar, mesmo longe de onde a tab se deixou
    act(() => vi.advanceTimersByTime(2100));
    step(0);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('a própria rolagem, arredondada ou presa na borda, não conta como da pessoa', async () => {
    const { set } = sized((v) => Math.min(v, 60) + 0.4);
    await listen();
    step(4);
    step(0);
    step(4);
    expect(set).toHaveBeenCalledTimes(3);
  });

  it('tocar de novo volta a acompanhar na hora', async () => {
    const { set, dragTo, scrolledTo } = sized();
    scrolledTo(60); // sem o evento
    await listen();
    step(0);
    expect(set).toHaveBeenCalledTimes(1);
    set.mockClear();
    dragTo(120);
    await listen();
    step(0);
    expect(set).toHaveBeenCalledTimes(1);
  });
});

describe('Tab com loop', () => {
  const button = (name: RegExp) => screen.getByRole('button', { name });
  const click = (name: RegExp) => act(async () => void fireEvent.click(button(name)));
  const call = (n: number) => vi.mocked(playSteps).mock.calls[n]![1];
  const tab = (over: Partial<TabProps> = {}) => <Tab src={SRC} caption="Riff" bpm={100} subdivision={4} loop {...over} />;

  it('sem `loop`, não há "Repetir" e o motor recebe só o de sempre', async () => {
    render(<Tab src={SRC} caption="Riff" />);
    expect(screen.queryByRole('button', { name: /Repetir/ })).toBeNull();
    await click(/Ouvir/);
    expect(Object.keys(call(0)).sort()).toEqual(['onStep', 'stepMs']);
    expect(button(/Ouvir/).textContent).toBe('Ouvir');
  });

  it('"Repetir" toca em loop, vira "Parar", e o destaque volta ao começo sem apagar', async () => {
    vi.useFakeTimers();
    const { container } = render(tab());
    await click(/^Repetir: Riff$/);
    expect(call(0)).toMatchObject({ loop: true, stepMs: 150 });
    act(() => call(0).onStep!(6));
    act(() => vi.advanceTimersByTime(60_000));
    expect(activeCols(container)).toEqual(['6']);
    act(() => call(0).onStep!(0));
    expect(activeCols(container)).toEqual(['0']);
    await click(/^Parar: Riff$/);
    expect(call(0).signal!.aborted).toBe(true);
    expect(activeCols(container)).toEqual([]);
    expect($tabPlaying.get()).toBeNull();
    expect(button(/Repetir/)).toBeTruthy();
    act(() => call(0).onStep!(2));
    expect(activeCols(container)).toEqual([]);
  });

  it('"Ouvir" toca uma vez e volta sozinho, sem cortar o fim da última nota', async () => {
    vi.useFakeTimers();
    render(tab());
    await click(/Ouvir/);
    expect(call(0).loop).toBe(false);
    expect(button(/Parar/).textContent).toBe('Parar');
    act(() => vi.advanceTimersByTime(7 * 150));
    expect(button(/Ouvir/)).toBeTruthy();
    expect(call(0).signal!.aborted).toBe(false);
    // tocar de novo cala o resto da vez anterior
    await click(/Ouvir/);
    expect(call(0).signal!.aborted).toBe(true);
  });

  it('cliques seguidos: nunca mais de um som vivo, e trocar de modo cala o anterior', async () => {
    let finish!: () => void;
    vi.mocked(playSteps).mockImplementationOnce(() => new Promise((r) => (finish = () => r({ ok: true }))));
    render(tab());
    for (const name of [/Repetir/, /Parar/, /Repetir/, /Ouvir/]) await click(name);
    await act(async () => finish());
    const signals = vi.mocked(playSteps).mock.calls.map((c) => c[1].signal!.aborted);
    expect(signals).toEqual([true, true, false]);
    expect(button(/Parar/).textContent).toBe('Parar');
    expect(button(/Repetir/)).toBeTruthy();
  });

  it.each<[string, Partial<TabProps>]>([
    ['a tab', { src: '0.6 3.6' }],
    ['o andamento', { bpm: 120 }],
    ['a afinação', { tuning: 'drop-d' }],
  ])('trocar %s para o som', async (_, change) => {
    const { rerender } = render(tab());
    await click(/Repetir/);
    rerender(tab());
    expect(call(0).signal!.aborted).toBe(false);
    rerender(tab(change));
    expect(call(0).signal!.aborted).toBe(true);
    expect(button(/Repetir/)).toBeTruthy();
  });

  it('sair da página e desmontar param o som', async () => {
    const { unmount } = render(tab());
    await click(/Repetir/);
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(call(0).signal!.aborted).toBe(true);
    await click(/Repetir/);
    unmount();
    expect(call(1).signal!.aborted).toBe(true);
    expect($tabPlaying.get()).toBeNull();
  });

  it('outra tab começando a tocar cala a repetição', async () => {
    render(tab());
    await click(/Repetir/);
    act(() => $tabPlaying.set('outra'));
    expect(call(0).signal!.aborted).toBe(true);
    expect(button(/Repetir/)).toBeTruthy();
    expect($tabPlaying.get()).toBe('outra');
  });

  it('animação reduzida: toca, para e volta, sem destaque', async () => {
    vi.useFakeTimers();
    document.documentElement.setAttribute('data-reduced-motion', 'true');
    render(tab());
    await click(/Ouvir/);
    expect(call(0).onStep).toBeUndefined();
    act(() => vi.advanceTimersByTime(7 * 150));
    expect(button(/Ouvir/)).toBeTruthy();
  });

  it('pedido já calado que termina em falha não mostra aviso no lugar do que toca', async () => {
    let fail!: () => void;
    vi.mocked(playSteps).mockImplementationOnce(() => new Promise((r) => (fail = () => r({ ok: false, reason: 'load-failed' }))));
    render(tab());
    await click(/Repetir/);
    await click(/Ouvir/);
    await act(async () => fail());
    expect(screen.getByRole('status').textContent).toBe('');
    expect(button(/Parar/)).toBeTruthy();
  });

  it('falha do áudio: avisa e o botão volta', async () => {
    vi.mocked(playSteps).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    render(tab());
    await click(/Repetir/);
    expect(screen.getByRole('status').textContent).toBe(TAB_AUDIO_FAILED_MESSAGE);
    expect(button(/Repetir/)).toBeTruthy();
  });
});
