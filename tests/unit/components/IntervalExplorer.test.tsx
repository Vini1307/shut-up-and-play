import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes } from '../../../src/audio/engine';
import { IntervalExplorer } from '../../../src/components/interval/IntervalExplorer';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

vi.mock('../../../src/audio/engine', () => ({
  playNotes: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const INDEX = '/shut-up-and-play/intervalos/';
const PAGE = '/shut-up-and-play/intervalos/quinta-justa/';

function visit(path: string, search = '') {
  window.history.replaceState(null, '', path + search);
}

function diagrams(container: HTMLElement): SVGSVGElement[] {
  return Array.from(container.querySelectorAll<SVGSVGElement>('svg'));
}

function markers(el: Element): SVGGElement[] {
  return Array.from(el.querySelectorAll<SVGGElement>('g[data-string][data-fret]'));
}

function at(el: Element, string: number, fret: number): SVGGElement | null {
  return el.querySelector<SVGGElement>(`g[data-string="${string}"][data-fret="${fret}"]`);
}

function active(el: Element): SVGGElement[] {
  return markers(el).filter((g) => g.hasAttribute('data-active'));
}

const isRoot = (g: Element | null) => g?.querySelector('rect') != null;

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'notas' });
  document.documentElement.removeAttribute('data-reduced-motion');
  vi.mocked(playNotes).mockClear();
  visit(PAGE);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('IntervalExplorer', () => {
  it('Lá 5J: dois diagramas, tônica na corda 6 casa 5 e o texto dos alvos', () => {
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    const [first, second] = diagrams(container);
    expect(diagrams(container)).toHaveLength(2);
    expect(isRoot(at(first!, 0, 5))).toBe(true);
    expect(at(first!, 0, 5)!.textContent).toBe('A');
    expect(at(first!, 1, 7)!.textContent).toBe('E');
    expect(isRoot(at(first!, 1, 7))).toBe(false);
    expect(isRoot(at(second!, 1, 0))).toBe(true);
    expect(screen.getByText('Corda 5, casa 7: 2 casas à frente')).toBeTruthy();
    expect(screen.getByText('Tônica na corda 6')).toBeTruthy();
    expect(screen.getByText('Tônica na corda 5')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Lá → Mi: 7 semitons' })).toBeTruthy();
  });

  it('na página do intervalo não há seletor de intervalo', () => {
    render(<IntervalExplorer intervalId="quinta-justa" />);
    expect(screen.queryByRole('group', { name: 'Intervalo' })).toBeNull();
  });

  it('2m usa "semitom" no singular', () => {
    render(<IntervalExplorer intervalId="segunda-menor" />);
    expect(screen.getByRole('heading', { name: 'Lá → Si♭: 1 semitom' })).toBeTruthy();
  });

  it('no índice, ?intervalo=terca-menor&tonica=mi mostra Mi → Sol', () => {
    visit(INDEX, '?intervalo=terca-menor&tonica=mi');
    render(<IntervalExplorer />);
    expect(screen.getByRole('heading', { name: 'Mi → Sol: 3 semitons' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^3m\b/ }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: 'Mi' }).getAttribute('aria-pressed')).toBe('true');
    expect(window.location.search).toBe('?intervalo=terca-menor&tonica=mi');
  });

  it('?tonica=xx cai em Lá e some da URL', () => {
    visit(INDEX, '?tonica=xx&intervalo=terca-menor');
    render(<IntervalExplorer />);
    expect(screen.getByRole('heading', { name: 'Lá → Dó: 3 semitons' })).toBeTruthy();
    expect(window.location.search).toBe('?intervalo=terca-menor');
    expect(window.location.pathname).toBe(INDEX);
  });

  it('?intervalo=xx no índice cai na quinta justa e some da URL', () => {
    visit(INDEX, '?intervalo=xx');
    render(<IntervalExplorer />);
    expect(screen.getByRole('heading', { name: 'Lá → Mi: 7 semitons' })).toBeTruthy();
    expect(window.location.search).toBe('');
  });

  it('escolher "3M" no índice grava ?intervalo=terca-maior', () => {
    visit(INDEX);
    render(<IntervalExplorer />);
    fireEvent.click(screen.getByRole('button', { name: /^3M\b/ }));
    expect(window.location.search).toBe('?intervalo=terca-maior');
    expect(screen.getByRole('heading', { name: 'Lá → Dó♯: 4 semitons' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /^5J\b/ }));
    expect(window.location.search).toBe('');
  });

  it('escolher a tônica grava ?tonica= (Lá, o padrão, sai da URL)', () => {
    render(<IntervalExplorer intervalId="quinta-justa" />);
    fireEvent.click(screen.getByRole('button', { name: 'Ré' }));
    expect(window.location.search).toBe('?tonica=re');
    expect(screen.getByRole('heading', { name: 'Ré → Lá: 7 semitons' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Lá' }));
    expect(window.location.search).toBe('');
  });

  it('trocar a afinação para drop-d muda a casa da tônica na corda 6', () => {
    visit(PAGE, '?tonica=re');
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    expect(isRoot(at(diagrams(container)[0]!, 0, 10))).toBe(true);
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-d' } });
    expect(isRoot(at(diagrams(container)[0]!, 0, 0))).toBe(true);
    expect(window.location.search).toBe('?tonica=re&afinacao=drop-d');
  });

  it('fora da afinação padrão, avisa que o texto da página usa a padrão', () => {
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    const note = () => container.querySelector('[data-tuning-note]');
    expect(note()).toBeNull();
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-d' } });
    expect(note()?.textContent).toBe('Os desenhos seguem a afinação Drop D. O texto da página usa a afinação padrão.');
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'padrao' } });
    expect(note()).toBeNull();
  });

  it('no índice (sem texto de página), não há aviso de afinação', () => {
    visit(INDEX, '?afinacao=drop-d');
    const { container } = render(<IntervalExplorer />);
    expect(container.querySelector('[data-tuning-note]')).toBeNull();
  });

  it('em graus, a tônica mostra "1" e o alvo "5J"', () => {
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'graus' });
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    const first = diagrams(container)[0]!;
    expect(at(first, 0, 5)!.textContent).toBe('1');
    expect(at(first, 1, 7)!.textContent).toBe('5J');
  });

  it('em graus, o alvo do trítono mostra "♭5" (o texto segue "4aum/5dim")', () => {
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'graus' });
    const { container } = render(<IntervalExplorer intervalId="tritono" />);
    const first = diagrams(container)[0]!;
    const targets = markers(first).filter((g) => !isRoot(g));
    expect(targets.length).toBeGreaterThan(0);
    for (const g of targets) expect(g.textContent).toBe('♭5');
    expect(first.getAttribute('aria-label')).toMatch(/Trítono \(4aum\/5dim\)/);
  });

  it('em dedos, o trítono também mostra "♭5"', () => {
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'dedos' });
    const { container } = render(<IntervalExplorer intervalId="tritono" />);
    const targets = markers(diagrams(container)[0]!).filter((g) => !isRoot(g));
    expect(targets.map((g) => g.textContent)).toEqual(targets.map(() => '♭5'));
  });

  it('na página do intervalo, um ?intervalo= perdido sai da URL (os outros ficam)', () => {
    visit(PAGE, '?intervalo=terca-menor&tonica=mi');
    render(<IntervalExplorer intervalId="quinta-justa" />);
    expect(window.location.search).toBe('?tonica=mi');
    expect(window.location.pathname).toBe(PAGE);
    expect(screen.getByRole('heading', { name: 'Mi → Si: 7 semitons' })).toBeTruthy();
  });

  it('"Subindo" toca tônica e alvo em sequência (600 ms) e acende o primeiro diagrama', async () => {
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Subindo' })));
    const [midis, mode, opts] = vi.mocked(playNotes).mock.calls[0]!;
    expect(midis).toEqual([45, 52]);
    expect(mode).toBe('sequence');
    expect(opts?.gapMs).toBe(600);
    const [first, second] = diagrams(container);
    act(() => opts!.onNote!(0));
    expect(active(first!)).toEqual([at(first!, 0, 5)]);
    act(() => opts!.onNote!(1));
    const targets = markers(first!).filter((g) => !isRoot(g));
    expect(targets.length).toBeGreaterThan(0);
    expect(active(first!)).toEqual(targets);
    expect(active(second!)).toHaveLength(0);
  });

  it('o destaque some 500 ms depois da última nota', async () => {
    vi.useFakeTimers();
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Subindo' })));
    const opts = vi.mocked(playNotes).mock.calls[0]![2]!;
    act(() => opts.onNote!(1));
    expect(active(container).length).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(499));
    expect(active(container).length).toBeGreaterThan(0);
    act(() => vi.advanceTimersByTime(1));
    expect(active(container)).toHaveLength(0);
  });

  it('"Descendo" toca alvo e tônica; "Juntas" toca as duas juntas e acende tudo', async () => {
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Descendo' })));
    const [down, downMode, downOpts] = vi.mocked(playNotes).mock.calls[0]!;
    expect(down).toEqual([52, 45]);
    expect(downMode).toBe('sequence');
    const first = diagrams(container)[0]!;
    act(() => downOpts!.onNote!(0));
    expect(active(first).every((g) => !isRoot(g))).toBe(true);
    act(() => downOpts!.onNote!(1));
    expect(active(first)).toEqual([at(first, 0, 5)]);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Juntas' })));
    const [both, bothMode, bothOpts] = vi.mocked(playNotes).mock.calls[1]!;
    expect(both).toEqual([45, 52]);
    expect(bothMode).toBe('together');
    act(() => bothOpts!.onNote!(0));
    expect(active(first)).toEqual(markers(first));
  });

  it('um 2º clique antes do fim deixa ativos só os marcadores da execução nova', async () => {
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Subindo' })));
    const first = vi.mocked(playNotes).mock.calls[0]![2]!;
    act(() => first.onNote!(0));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Descendo' })));
    const second = vi.mocked(playNotes).mock.calls[1]![2]!;
    act(() => second.onNote!(1)); // tônica
    act(() => first.onNote!(1)); // alvos da execução velha: ignorado
    const board = diagrams(container)[0]!;
    expect(active(board)).toEqual([at(board, 0, 5)]);
  });

  it('trocar a tônica ou a afinação apaga o destaque', async () => {
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Subindo' })));
    const opts = vi.mocked(playNotes).mock.calls[0]![2]!;
    act(() => opts.onNote!(0));
    expect(active(container)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Mi' }));
    expect(active(container)).toHaveLength(0);
    act(() => opts.onNote!(1));
    expect(active(container)).toHaveLength(0);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Subindo' })));
    const again = vi.mocked(playNotes).mock.calls[1]![2]!;
    act(() => again.onNote!(0));
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-d' } });
    expect(active(container)).toHaveLength(0);
  });

  it('com animação reduzida, o som toca sem destaque', async () => {
    document.documentElement.setAttribute('data-reduced-motion', 'true');
    const { container } = render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Subindo' })));
    expect(playNotes).toHaveBeenCalledTimes(1);
    const opts = vi.mocked(playNotes).mock.calls[0]![2];
    act(() => opts?.onNote?.(0));
    expect(active(container)).toHaveLength(0);
  });

  it('falha do áudio mostra o aviso', async () => {
    vi.mocked(playNotes).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    render(<IntervalExplorer intervalId="quinta-justa" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Juntas' })));
    expect(screen.getByRole('status').textContent).toMatch(/Não foi possível carregar o áudio/);
  });

  it('no iPhone, avisa do modo silencioso até "Entendi"', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', platform: 'iPhone', maxTouchPoints: 5 });
    render(<IntervalExplorer intervalId="quinta-justa" />);
    expect(screen.getByText(/desligue o modo silencioso/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(screen.queryByText(/desligue o modo silencioso/)).toBeNull();
  });

  it('canhoto: o Fretboard espelha as cordas', () => {
    const right = render(<IntervalExplorer intervalId="quinta-justa" />);
    const xRight = at(diagrams(right.container)[0]!, 0, 5)!.querySelector('rect')!.getAttribute('x');
    cleanup();
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'notas', leftHanded: true });
    const left = render(<IntervalExplorer intervalId="quinta-justa" />);
    const xLeft = at(diagrams(left.container)[0]!, 0, 5)!.querySelector('rect')!.getAttribute('x');
    expect(xLeft).not.toBe(xRight);
  });
});
