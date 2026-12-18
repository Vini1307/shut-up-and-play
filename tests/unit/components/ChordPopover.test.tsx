import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ChordPopover, chordText, resolveChord } from '../../../src/components/chord/ChordPopover';
import { chordPath } from '../../../src/lib/chordRoutes';
import { DEFAULT_SETTINGS, $settings, type Settings } from '../../../src/stores/settings';
import { QUALITY_IDS, ROOTS, chordSymbol } from '../../../src/theory';

/** Simula computador ((hover: hover)) ou celular ((hover: none)). */
function pointer(kind: 'mouse' | 'touch') {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (q: string) =>
      ({
        matches: q.includes('hover: hover') ? kind === 'mouse' : q.includes('hover: none') && kind === 'touch',
        media: q,
      }) as MediaQueryList,
  );
}

function settings(patch: Partial<Settings>) {
  $settings.set({ ...DEFAULT_SETTINGS, ...patch });
}

function tooltip(): HTMLElement {
  return screen.getByRole('tooltip', { hidden: true });
}

function isOpen(): boolean {
  return tooltip().hasAttribute('data-open');
}

function openByFocus(el: HTMLElement) {
  act(() => el.focus());
}

/** Centro horizontal do marcador: cx do círculo ou x + width/2 do quadrado. */
function markerX(svg: Element, string: number): number {
  const g = svg.querySelector(`[data-string="${string}"]`);
  if (!g) throw new Error(`sem marcador na corda ${string}`);
  const c = g.querySelector('circle');
  if (c) return Number(c.getAttribute('cx'));
  const r = g.querySelector('rect')!;
  return Number(r.getAttribute('x')) + Number(r.getAttribute('width')) / 2;
}

beforeEach(() => {
  localStorage.clear();
  settings({});
  pointer('mouse');
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('ChordPopover', () => {
  it('o chip é um link para a página do acorde, ligado ao popover por aria-describedby', () => {
    render(<ChordPopover symbol="Am" />);
    const chip = screen.getByRole('link', { name: 'Am' });
    expect(chip.getAttribute('href')).toBe('/shut-up-and-play/acordes/la/menor/');
    expect(chip.getAttribute('aria-describedby')).toBe(tooltip().id);
    expect(tooltip().getAttribute('popover')).toBe('manual');
    // fechado: nada de diagrama calculado
    expect(isOpen()).toBe(false);
    expect(tooltip().querySelector('svg')).toBeNull();
  });

  it('foco no chip "Am" abre o popover com o diagrama (role="img")', () => {
    render(<ChordPopover symbol="Am" />);
    openByFocus(screen.getByRole('link', { name: 'Am' }));
    expect(isOpen()).toBe(true);
    const img = screen.getByRole('img');
    expect(tooltip().contains(img)).toBe(true);
    expect(img.getAttribute('aria-label')).toContain('Diagrama de Am');
    expect(tooltip().textContent).toContain('Lá menor');
  });

  it('Esc fecha e devolve o foco ao chip', () => {
    render(<ChordPopover symbol="Am" />);
    const chip = screen.getByRole('link', { name: 'Am' });
    openByFocus(chip);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(isOpen()).toBe(false);
    expect(document.activeElement).toBe(chip);
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('canhoto: o marcador da corda 0 fica à direita do da corda 5', () => {
    settings({ leftHanded: true });
    render(<ChordPopover symbol="E" />);
    openByFocus(screen.getByRole('link', { name: 'E' }));
    const svg = screen.getByRole('img');
    expect(markerX(svg, 0)).toBeGreaterThan(markerX(svg, 5));
  });

  it('7 cordas em Lá: 7 cordas e tudo dentro da viewBox, que cabe em 160 px', () => {
    settings({ tuning: '7-cordas-la' });
    render(<ChordPopover symbol="Am" />);
    openByFocus(screen.getByRole('link', { name: 'Am' }));
    const svg = screen.getByRole('img');
    expect(svg.querySelectorAll('[data-role="string"]')).toHaveLength(7);

    const [x0, y0, w, h] = svg.getAttribute('viewBox')!.split(' ').map(Number) as [number, number, number, number];
    expect([x0, y0]).toEqual([0, 0]);
    // em 160 px de largura o diagrama fica com altura de popover (sem rolar)
    expect((160 * h) / w).toBeLessThan(220);
    const inside = (x: number, y: number) => x >= 0 && x <= w && y >= 0 && y <= h;
    for (const l of svg.querySelectorAll('line')) {
      const n = (a: string) => Number(l.getAttribute(a));
      expect(inside(n('x1'), n('y1')) && inside(n('x2'), n('y2'))).toBe(true);
    }
    for (const c of svg.querySelectorAll('circle')) {
      const cx = Number(c.getAttribute('cx'));
      const cy = Number(c.getAttribute('cy'));
      const r = Number(c.getAttribute('r'));
      expect(inside(cx - r, cy - r) && inside(cx + r, cy + r)).toBe(true);
    }
    // o contêiner do diagrama é o de 160 px do popover
    expect(svg.parentElement!.getAttribute('data-diagram')).not.toBeNull();
  });

  it('"Ver acorde completo" leva à página com a afinação atual', () => {
    settings({ tuning: 'drop-d' });
    render(<ChordPopover symbol="Am" />);
    openByFocus(screen.getByRole('link', { name: 'Am' }));
    const more = screen.getByRole('link', { name: 'Ver acorde completo' });
    expect(more.getAttribute('href')).toBe('/shut-up-and-play/acordes/la/menor/?afinacao=drop-d');
  });

  it('com tuning="drop-d" ignora $settings: D5 com as cordas 6, 5 e 4 soltas e link com a afinação', () => {
    settings({ tuning: 'padrao' });
    render(<ChordPopover symbol="D5" tuning="drop-d" />);
    const chip = screen.getByRole('link', { name: 'D5' });
    expect(chip.getAttribute('href')).toBe('/shut-up-and-play/acordes/re/5/?afinacao=drop-d');
    openByFocus(chip);
    const svg = screen.getByRole('img');
    for (const s of [0, 1, 2]) {
      expect(svg.querySelector(`[data-string="${s}"][data-fret="0"]`), `corda ${6 - s}`).not.toBeNull();
    }
    const more = screen.getByRole('link', { name: 'Ver acorde completo' });
    expect(more.getAttribute('href')!.endsWith('?afinacao=drop-d')).toBe(true);
  });

  it('com tuning="padrao" e drop-d salvo, chip e "Ver acorde completo" mantêm ?afinacao=padrao', () => {
    settings({ tuning: 'drop-d' });
    render(<ChordPopover symbol="Em" tuning="padrao" />);
    const chip = screen.getByRole('link', { name: 'Em' });
    expect(chip.getAttribute('href')!.endsWith('?afinacao=padrao')).toBe(true);
    openByFocus(chip);
    const more = screen.getByRole('link', { name: 'Ver acorde completo' });
    expect(more.getAttribute('href')!.endsWith('?afinacao=padrao')).toBe(true);
  });

  it('símbolo inválido vira só texto: sem botão, link ou popover', () => {
    const errors = vi.spyOn(console, 'error');
    const { container } = render(<ChordPopover symbol="xyz" />);
    expect(container.textContent).toBe('xyz');
    expect(container.querySelector('a, button, [popover], [role="tooltip"]')).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  it('acorde com baixo não tem diagrama, mas sai na grafia do site (♯/♭)', () => {
    expect(chordText('E7/G#')).toBe('E7/G♯');
    expect(chordText('Gm/Bb')).toBe('Gm/B♭');
    expect(chordText('F#m7')).toBe('F♯m7');
    expect(chordText('xyz#')).toBe('xyz#'); // não é acorde: fica como veio
    const { container } = render(<ChordPopover symbol="E7/G#" />);
    expect(container.textContent).toBe('E7/G♯');
    expect(container.querySelector('a')).toBeNull();
  });

  it('E9: link para a página e popover com o desenho', () => {
    render(<ChordPopover symbol="E9" />);
    expect(screen.queryByRole('button', { name: 'E9' })).toBeNull();
    const chip = screen.getByRole('link', { name: 'E9' });
    expect(chip.getAttribute('href')).toBe('/shut-up-and-play/acordes/mi/9/');
    openByFocus(chip);
    expect(isOpen()).toBe(true);
    expect(screen.getByRole('img')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver acorde completo' })).toBeTruthy();
  });

  describe('computador ((hover: hover))', () => {
    it('passar o mouse abre; sair fecha depois de 150 ms; voltar ao popover mantém aberto', () => {
      vi.useFakeTimers();
      render(<ChordPopover symbol="Am" />);
      const chip = screen.getByRole('link', { name: 'Am' });
      fireEvent.pointerEnter(chip, { pointerType: 'mouse' });
      expect(isOpen()).toBe(true);

      fireEvent.pointerLeave(chip, { pointerType: 'mouse' });
      act(() => vi.advanceTimersByTime(100));
      fireEvent.pointerEnter(tooltip(), { pointerType: 'mouse' });
      act(() => vi.advanceTimersByTime(300));
      expect(isOpen()).toBe(true);

      fireEvent.pointerLeave(tooltip(), { pointerType: 'mouse' });
      act(() => vi.advanceTimersByTime(149));
      expect(isOpen()).toBe(true);
      act(() => vi.advanceTimersByTime(1));
      expect(isOpen()).toBe(false);
    });

    it('o clique navega (não é cancelado)', () => {
      render(<ChordPopover symbol="Am" />);
      const chip = screen.getByRole('link', { name: 'Am' });
      fireEvent.pointerEnter(chip, { pointerType: 'mouse' });
      expect(fireEvent.click(chip)).toBe(true);
    });

    it('perder o foco para fora fecha', () => {
      render(
        <>
          <ChordPopover symbol="Am" />
          <button type="button">fora</button>
        </>,
      );
      openByFocus(screen.getByRole('link', { name: 'Am' }));
      act(() => screen.getByRole('button', { name: 'fora' }).focus());
      expect(isOpen()).toBe(false);
    });
  });

  describe('celular ((hover: none))', () => {
    beforeEach(() => pointer('touch'));

    it('1º toque abre sem navegar; 2º toque no mesmo chip navega', () => {
      render(<ChordPopover symbol="Am" />);
      const chip = screen.getByRole('link', { name: 'Am' });
      fireEvent.pointerDown(chip, { pointerType: 'touch' });
      fireEvent.pointerEnter(chip, { pointerType: 'touch' });
      expect(fireEvent.click(chip)).toBe(false); // preventDefault
      expect(isOpen()).toBe(true);

      fireEvent.pointerDown(chip, { pointerType: 'touch' });
      expect(fireEvent.click(chip)).toBe(true);
    });

    it('o foco vindo do toque não abre antes do clique (senão o 1º toque navegaria)', () => {
      render(<ChordPopover symbol="Am" />);
      const chip = screen.getByRole('link', { name: 'Am' });
      fireEvent.pointerDown(chip, { pointerType: 'touch' });
      act(() => chip.focus());
      expect(isOpen()).toBe(false);
      expect(fireEvent.click(chip)).toBe(false);
      expect(isOpen()).toBe(true);
    });

    it('tocar fora fecha', () => {
      render(
        <>
          <ChordPopover symbol="Am" />
          <p>fora</p>
        </>,
      );
      fireEvent.click(screen.getByRole('link', { name: 'Am' }));
      expect(isOpen()).toBe(true);
      fireEvent.pointerDown(screen.getByText('fora'), { pointerType: 'touch' });
      expect(isOpen()).toBe(false);
    });

    it('tocar dentro do popover não fecha', () => {
      render(<ChordPopover symbol="Am" />);
      fireEvent.click(screen.getByRole('link', { name: 'Am' }));
      fireEvent.pointerDown(screen.getByRole('img'), { pointerType: 'touch' });
      expect(isOpen()).toBe(true);
    });
  });
});

describe('resolveChord', () => {
  it('cada um dos 240 símbolos aponta para a sua página', () => {
    for (const r of ROOTS) {
      for (const q of QUALITY_IDS) {
        const c = resolveChord(chordSymbol(r.note, q));
        expect(c?.href, chordSymbol(r.note, q)).toBe(chordPath(r.slug, q));
      }
    }
  });

  it('grafia enarmônica cai na página canônica da raiz (D♭ → dó sustenido)', () => {
    expect(resolveChord('Dbm')?.href).toBe(chordPath('do-sustenido', 'menor'));
    expect(resolveChord('Dbm')?.text).toBe('D♭m');
  });

  it('E9 tem página; inválido é null', () => {
    expect(resolveChord('E9')?.href).toBe(chordPath('mi', '9'));
    expect(resolveChord('xyz')).toBeNull();
  });
});
