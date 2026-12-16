import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes } from '../../../src/audio/engine';
import { ScaleExplorer } from '../../../src/components/scale/ScaleExplorer';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';

vi.mock('../../../src/audio/engine', () => ({
  playNotes: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const PATH = '/shut-up-and-play/escalas/la/pentatonica-menor/';

function visit(search: string) {
  window.history.replaceState(null, '', PATH + search);
}

function markers(container: HTMLElement): SVGGElement[] {
  return Array.from(container.querySelectorAll<SVGGElement>('g[data-string][data-fret]'));
}

function at(container: HTMLElement, string: number, fret: number): SVGGElement | null {
  return container.querySelector<SVGGElement>(`g[data-string="${string}"][data-fret="${fret}"]`);
}

function fretsOn(container: HTMLElement, string: number): number[] {
  return markers(container)
    .filter((g) => g.getAttribute('data-string') === String(string))
    .map((g) => Number(g.getAttribute('data-fret')))
    .sort((a, b) => a - b);
}

function active(container: HTMLElement): SVGGElement[] {
  return markers(container).filter((g) => g.hasAttribute('data-active'));
}

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'notas' });
  document.documentElement.removeAttribute('data-reduced-motion');
  vi.mocked(playNotes).mockClear();
  visit('');
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('ScaleExplorer', () => {
  it('Lá pentatônica menor no braço inteiro: nomes das notas e tônica marcada', () => {
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    // corda 6 (Mi), notas A C D E G: 0 E, 3 G, 5 A, 8 C, 10 D, 12 E, 15 G
    expect(fretsOn(container, 0)).toEqual([0, 3, 5, 8, 10, 12, 15]);
    const labels = [0, 3, 5, 8, 10].map((f) => at(container, 0, f)!.textContent);
    expect(labels).toEqual(['E', 'G', 'A', 'C', 'D']);
    // tônica: quadrado (isRoot)
    expect(at(container, 0, 5)!.querySelector('rect')).not.toBeNull();
    expect(at(container, 0, 3)!.querySelector('rect')).toBeNull();
    expect(screen.getByRole('button', { name: 'Braço inteiro' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('no servidor (antes de medir) o braço inteiro sai nas duas orientações, para o CSS escolher', () => {
    const html = renderToString(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(html.match(/<svg/g)).toHaveLength(2);
    expect(html).toMatch(/data-orientation="vertical" data-pending=""/);
    expect(html).toMatch(/data-orientation="horizontal" data-pending=""/);
  });

  it('em dedos mostra o grau e avisa numa linha', () => {
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'dedos' });
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(at(container, 0, 5)!.textContent).toBe('1');
    expect(screen.getByText('Nas escalas, mostramos os graus no lugar dos dedos.')).toBeTruthy();
  });

  it('em notas e graus não mostra o aviso dos dedos', () => {
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.queryByText(/no lugar dos dedos/)).toBeNull();
  });

  it('o braço traz inlays e números de casa e o nome da escala no rótulo', () => {
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelectorAll('[data-inlay]').length).toBeGreaterThan(0);
    expect(container.querySelector('[data-fret-number="12"]')).not.toBeNull();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Lá pentatônica menor, braço inteiro, afinação Padrão',
    );
  });

  it('trocar a vista ou a afinação durante o "Ouvir" apaga o destaque', async () => {
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Ouvir a escala' })));
    const opts = vi.mocked(playNotes).mock.calls[0]![2]!;
    act(() => opts.onNote!(0));
    expect(active(container)).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Desenho 1' }));
    expect(active(container)).toHaveLength(0);
    act(() => opts.onNote!(1)); // nota velha não acende nada no desenho
    expect(active(container)).toHaveLength(0);

    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Ouvir a escala' })));
    const second = vi.mocked(playNotes).mock.calls[1]![2]!;
    act(() => second.onNote!(0));
    expect(active(container)).toHaveLength(1);
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-d' } });
    expect(active(container)).toHaveLength(0);
    act(() => second.onNote!(1));
    expect(active(container)).toHaveLength(0);
  });

  it('no iPhone, avisa do modo silencioso até "Entendi"', () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', platform: 'iPhone', maxTouchPoints: 5 });
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.getByText(/desligue o modo silencioso/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Entendi' }));
    expect(screen.queryByText(/desligue o modo silencioso/)).toBeNull();
    expect($settings.get().iosNoticeDismissed).toBe(true);
    cleanup();
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.queryByText(/desligue o modo silencioso/)).toBeNull();
  });

  it('fora do iPhone não há aviso do modo silencioso', () => {
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.queryByText(/desligue o modo silencioso/)).toBeNull();
  });

  it('?afinacao=padrao explícito (com outra salva) sobrevive ao seletor e ao link da relativa', () => {
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'notas', tuning: 'drop-d' });
    const assign = vi.fn();
    const original = window.location.assign;
    Object.defineProperty(window.location, 'assign', { value: assign, configurable: true });
    try {
      visit('?afinacao=padrao');
      render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
      expect(screen.getByRole('link', { name: 'Dó pentatônica maior' }).getAttribute('href')).toBe(
        '/shut-up-and-play/escalas/do/pentatonica-maior/?afinacao=padrao',
      );
      fireEvent.click(screen.getByRole('button', { name: 'Tônica E (Mi)' }));
      expect(assign).toHaveBeenLastCalledWith('/shut-up-and-play/escalas/mi/pentatonica-menor/?afinacao=padrao');
    } finally {
      Object.defineProperty(window.location, 'assign', { value: original, configurable: true });
    }
  });

  it('relativa e acordes da ilha são h3 (a ilha fica sob o h2 da página)', () => {
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Mesmas notas, outra tônica' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Acordes da escala' })).toBeTruthy();
  });

  it('em graus mostra o grau', () => {
    $settings.set({ ...DEFAULT_SETTINGS, labelMode: 'graus' });
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(at(container, 0, 5)!.textContent).toBe('1');
    expect(at(container, 0, 8)!.textContent).toBe('♭3');
  });

  it('notas com acidente aparecem em unicode', () => {
    const { container } = render(<ScaleExplorer rootSlug="fa-sustenido" type="menor" />);
    // corda 6 solta: E (♭7 de F♯ menor); casa 2: F♯
    expect(at(container, 0, 2)!.textContent).toBe('F♯');
  });

  it('"Desenho 1" mostra só as 12 posições do desenho e grava ?desenho=1', () => {
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    fireEvent.click(screen.getByRole('button', { name: 'Desenho 1' }));
    expect(markers(container)).toHaveLength(12);
    expect(fretsOn(container, 0)).toEqual([5, 8]);
    expect(window.location.search).toBe('?desenho=1');
    expect(screen.getByRole('button', { name: 'Desenho 1' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'Braço inteiro' }));
    expect(window.location.search).toBe('');
  });

  it('?desenho=2 na URL abre o desenho 2', () => {
    visit('?desenho=2');
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.getByRole('button', { name: 'Desenho 2' }).getAttribute('aria-pressed')).toBe('true');
    expect(window.location.search).toBe('?desenho=2');
  });

  it.each(['9', '0', 'abc', '6'])('?desenho=%s cai no braço inteiro e some da URL', (raw) => {
    visit(`?desenho=${raw}`);
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    expect(screen.getByRole('button', { name: 'Braço inteiro' }).getAttribute('aria-pressed')).toBe('true');
    expect(window.location.search).toBe('');
    expect(window.location.pathname).toBe(PATH);
  });

  it('desenho perto do fim do braço: casas do diagrama cobrem todas as posições', () => {
    visit('?desenho=5');
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    const frets = markers(container).map((g) => Number(g.getAttribute('data-fret')));
    expect(frets.length).toBe(12);
    expect(Math.max(...frets)).toBeLessThanOrEqual(24);
  });

  it('trocar a afinação para drop-d muda as casas da corda 6', () => {
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    fireEvent.change(screen.getByLabelText('Afinação'), { target: { value: 'drop-d' } });
    // corda 6 em Ré: D(0) E(2) G(5) A(7) C(10) D(12) E(14)
    expect(fretsOn(container, 0)).toEqual([0, 2, 5, 7, 10, 12, 14]);
    expect(window.location.search).toBe('?afinacao=drop-d');
  });

  it('"Ouvir a escala" toca com 300 ms e o destaque anda; um 2º clique não deixa dois ativos', async () => {
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    const button = screen.getByRole('button', { name: 'Ouvir a escala' });
    await act(async () => fireEvent.click(button));
    expect(playNotes).toHaveBeenCalledTimes(1);
    const [midis, mode, opts] = vi.mocked(playNotes).mock.calls[0]!;
    expect(mode).toBe('sequence');
    expect(opts?.gapMs).toBe(300);
    // Lá mais grave em 0–15: corda 6 casa 5 (A2 = 45); uma oitava subindo e descendo
    expect(midis).toEqual([45, 48, 50, 52, 55, 57, 55, 52, 50, 48, 45]);
    act(() => opts!.onNote!(0));
    expect(active(container)).toHaveLength(1);
    expect(active(container)[0]).toBe(at(container, 0, 5));
    act(() => opts!.onNote!(1));
    expect(active(container)).toHaveLength(1);

    await act(async () => fireEvent.click(button));
    const second = vi.mocked(playNotes).mock.calls[1]![2]!;
    act(() => second.onNote!(0));
    act(() => opts!.onNote!(3)); // destaque antigo foi cancelado
    expect(active(container)).toHaveLength(1);
    expect(active(container)[0]).toBe(at(container, 0, 5));
  });

  it('um 2º clique enquanto o áudio ainda carrega é ignorado (o destaque do 1º continua)', async () => {
    let release!: (r: { ok: true }) => void;
    vi.mocked(playNotes).mockImplementationOnce(() => new Promise((r) => (release = r)));
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    const button = screen.getByRole('button', { name: 'Ouvir a escala' });
    await act(async () => fireEvent.click(button));
    await act(async () => fireEvent.click(button));
    expect(playNotes).toHaveBeenCalledTimes(1);
    await act(async () => release({ ok: true }));
    const opts = vi.mocked(playNotes).mock.calls[0]![2]!;
    act(() => opts.onNote!(0));
    expect(active(container)).toHaveLength(1);
  });

  it('no desenho, toca as posições do desenho em ordem de altura, subindo e descendo', async () => {
    visit('?desenho=1');
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Ouvir a escala' })));
    const midis = vi.mocked(playNotes).mock.calls[0]![0];
    expect(midis).toHaveLength(23);
    expect(midis.slice(0, 12)).toEqual([...midis.slice(0, 12)].sort((a, b) => a - b));
    expect(midis.slice(11)).toEqual([...midis.slice(0, 12)].reverse());
  });

  it('com animação reduzida, o som toca sem destaque', async () => {
    document.documentElement.setAttribute('data-reduced-motion', 'true');
    const { container } = render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Ouvir a escala' })));
    expect(playNotes).toHaveBeenCalledTimes(1);
    const opts = vi.mocked(playNotes).mock.calls[0]![2];
    act(() => opts?.onNote?.(0));
    expect(active(container)).toHaveLength(0);
  });

  it('falha do áudio mostra o aviso', async () => {
    vi.mocked(playNotes).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Ouvir a escala' })));
    expect(screen.getByRole('status').textContent).toMatch(/Não foi possível carregar o áudio/);
  });

  it('link da relativa aponta para Dó pentatônica maior', () => {
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    const link = screen.getByRole('link', { name: 'Dó pentatônica maior' });
    expect(link.getAttribute('href')).toBe('/shut-up-and-play/escalas/do/pentatonica-maior/');
  });

  it('blues não tem relativa', () => {
    render(<ScaleExplorer rootSlug="la" type="blues" />);
    expect(screen.queryByText(/Mesmas notas, outra tônica/)).toBeNull();
  });

  it('acordes da escala: chips com link para o acorde e o grau ao lado', () => {
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
    const am = screen.getByRole('link', { name: 'Am' });
    expect(am.getAttribute('href')).toContain('/acordes/la/menor/');
    expect(am.closest('li')!.textContent).toContain('i');
  });

  it('showLinks={false} esconde a relativa e os acordes (a página já os mostra em texto estático)', () => {
    render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" showLinks={false} />);
    expect(screen.queryByText(/Mesmas notas, outra tônica/)).toBeNull();
    expect(screen.queryByText(/Acordes da escala/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Ouvir a escala' })).toBeTruthy();
  });

  it('o seletor de tônica e tipo navega para a página da escala, mantendo a afinação', () => {
    const assign = vi.fn();
    const original = window.location.assign;
    Object.defineProperty(window.location, 'assign', { value: assign, configurable: true });
    try {
      visit('?afinacao=drop-d');
      render(<ScaleExplorer rootSlug="la" type="pentatonica-menor" />);
      fireEvent.click(screen.getByRole('button', { name: 'Tônica E (Mi)' }));
      expect(assign).toHaveBeenLastCalledWith('/shut-up-and-play/escalas/mi/pentatonica-menor/?afinacao=drop-d');
      fireEvent.click(screen.getByRole('button', { name: 'Escala blues' }));
      expect(assign).toHaveBeenLastCalledWith('/shut-up-and-play/escalas/la/blues/?afinacao=drop-d');
    } finally {
      Object.defineProperty(window.location, 'assign', { value: original, configurable: true });
    }
  });

  it('"Mais escalas" vem fechado nas primeiras escalas e continua como o visitante deixar', () => {
    const { container, rerender } = render(<ScaleExplorer rootSlug="mi" type="blues" />);
    expect(container.querySelector('details')!.open).toBe(false);
    rerender(<ScaleExplorer rootSlug="mi" type="iwato" />);
    const details = container.querySelector('details')!;
    expect(details.open).toBe(true);
    details.open = false;
    fireEvent.click(screen.getByRole('button', { name: 'Desenho 1' }));
    expect(details.open).toBe(false);
  });

  it('"Mais escalas" já vem aberto numa das escalas dele, diz qual é e troca de tipo mantendo a afinação', () => {
    const assign = vi.fn();
    const original = window.location.assign;
    Object.defineProperty(window.location, 'assign', { value: assign, configurable: true });
    try {
      visit('?afinacao=drop-d');
      const { container } = render(<ScaleExplorer rootSlug="mi" type="frigio-dominante" />);
      const details = container.querySelector('details')!;
      expect(details.open).toBe(true);
      expect(details.querySelector('summary')!.textContent).toBe('Mais escalas (atual: Frígio dominante)');
      const first = screen.getByRole('group', { name: 'Tipo de escala' });
      expect([...first.querySelectorAll('button')].map((b) => b.textContent)).toEqual([
        'Pentatônica menor', 'Pentatônica maior', 'Escala blues', 'Escala maior', 'Escala menor natural',
      ]);
      expect([...details.querySelectorAll('[role="group"]')].map((g) => g.querySelectorAll('button').length)).toEqual([3, 4, 5]);
      fireEvent.click([...details.querySelectorAll('button')].find((b) => b.textContent === 'Menor harmônica')!);
      expect(assign).toHaveBeenLastCalledWith('/shut-up-and-play/escalas/mi/menor-harmonica/?afinacao=drop-d');
    } finally {
      Object.defineProperty(window.location, 'assign', { value: original, configurable: true });
    }
  });

  it('a tônica sai na grafia da escala, e o seletor continua com a da URL', () => {
    const { container } = render(<ScaleExplorer rootSlug="la-bemol" type="frigio" />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Sol♯ frígio/);
    expect(at(container, 0, 4)!.textContent).toBe('G♯');
    expect(screen.getByRole('button', { name: 'Tônica A♭ (Lá♭)' }).getAttribute('aria-pressed')).toBe('true');
  });
});
