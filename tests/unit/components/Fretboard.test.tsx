import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Fretboard, type FretboardProps } from '../../../src/components/fretboard/Fretboard';
import { getTuning } from '../../../src/theory';

afterEach(cleanup);

const padrao = getTuning('padrao')!;

function base(overrides: Partial<FretboardProps> = {}): FretboardProps {
  return {
    tuning: padrao,
    orientation: 'vertical',
    frets: { from: 1, to: 4 },
    markers: [
      { string: 0, fret: 3, label: '3', isRoot: true },
      { string: 5, fret: 3, label: '4' },
    ],
    leftHanded: false,
    ariaLabel: 'Diagrama de teste',
    ...overrides,
  };
}

function marker(container: HTMLElement, string: number): Element {
  const el = container.querySelector(`[data-string="${string}"]`);
  if (!el) throw new Error(`sem marcador na corda ${string}`);
  return el;
}

/** Centro horizontal do marcador: cx do círculo ou x + width/2 do quadrado. */
function markerX(el: Element): number {
  const c = el.querySelector('circle');
  if (c) return Number(c.getAttribute('cx'));
  const r = el.querySelector('rect')!;
  return Number(r.getAttribute('x')) + Number(r.getAttribute('width')) / 2;
}

describe('Fretboard', () => {
  it('vertical destro: corda grave (0) fica à esquerda da aguda (5)', () => {
    const { container } = render(<Fretboard {...base()} />);
    expect(markerX(marker(container, 0))).toBeLessThan(markerX(marker(container, 5)));
  });

  it('vertical canhoto: espelha, corda grave fica à direita', () => {
    const { container } = render(<Fretboard {...base({ leftHanded: true })} />);
    expect(markerX(marker(container, 0))).toBeGreaterThan(markerX(marker(container, 5)));
  });

  it('raiz é quadrado arredondado (rect); as demais notas são círculos', () => {
    const { container } = render(<Fretboard {...base()} />);
    const root = marker(container, 0);
    const other = marker(container, 5);
    expect(root.querySelector('rect')).not.toBeNull();
    expect(root.querySelector('circle')).toBeNull();
    expect(other.querySelector('circle')).not.toBeNull();
    expect(other.querySelector('rect')).toBeNull();
  });

  it('marcador com active ganha a classe e data-active; os outros não', () => {
    const { container } = render(
      <Fretboard
        {...base({
          markers: [
            { string: 0, fret: 3, active: true },
            { string: 5, fret: 3 },
          ],
        })}
      />,
    );
    const on = marker(container, 0);
    const off = marker(container, 5);
    expect(on.hasAttribute('data-active')).toBe(true);
    expect(on.getAttribute('class')).toMatch(/active/);
    expect(off.hasAttribute('data-active')).toBe(false);
    expect(off.getAttribute('class') ?? '').not.toMatch(/active/);
  });

  it('tem role="img" com aria-label', () => {
    const { getByRole } = render(<Fretboard {...base()} />);
    expect(getByRole('img').getAttribute('aria-label')).toBe('Diagrama de teste');
  });

  it('7 cordas desenha 7 linhas de corda', () => {
    const { container } = render(
      <Fretboard {...base({ tuning: getTuning('7-cordas-padrao')!, markers: [] })} />,
    );
    expect(container.querySelectorAll('[data-role="string"]')).toHaveLength(7);
  });

  it('horizontal destro: pestana à esquerda e grave embaixo; canhoto espelha só o eixo das casas', () => {
    const props = base({
      orientation: 'horizontal',
      frets: { from: 1, to: 12 },
      markers: [
        { string: 0, fret: 1, label: 'F' },
        { string: 5, fret: 5, label: 'A' },
      ],
    });
    const centre = (el: Element) => {
      const c = el.querySelector('circle')!;
      return { x: Number(c.getAttribute('cx')), y: Number(c.getAttribute('cy')) };
    };
    const rh = render(<Fretboard {...props} />);
    const low = centre(marker(rh.container, 0));
    const high = centre(marker(rh.container, 5));
    expect(low.x).toBeLessThan(high.x);
    expect(low.y).toBeGreaterThan(high.y);
    rh.unmount();

    const lh = render(<Fretboard {...props} leftHanded />);
    const lowL = centre(marker(lh.container, 0));
    const highL = centre(marker(lh.container, 5));
    expect(lowL.x).toBeGreaterThan(highL.x);
    expect(lowL.y).toBeGreaterThan(highL.y);
  });

  it('cordas em vibrating ganham a classe de vibração', () => {
    const { container } = render(<Fretboard {...base({ vibrating: [2] })} />);
    const strings = container.querySelectorAll('[data-role="string"]');
    expect(strings[2]!.getAttribute('class')).toMatch(/vibrating/);
    expect(strings[1]!.getAttribute('class') ?? '').not.toMatch(/vibrating/);
  });

  it('vertical sem fretMarkers (diagrama de acorde): sem inlays nem números; só o "5ª" fora da pestana', () => {
    const { container } = render(<Fretboard {...base({ frets: { from: 1, to: 15 } })} />);
    expect(container.querySelectorAll('[data-inlay]')).toHaveLength(0);
    expect(container.querySelectorAll('[data-fret-number]')).toHaveLength(0);
    const shifted = render(<Fretboard {...base({ frets: { from: 5, to: 8 } })} />).container;
    expect(shifted.querySelectorAll('[data-fret-number]')).toHaveLength(0);
    expect(shifted.textContent).toContain('5ª');
  });

  it('vertical com fretMarkers: inlays (12 duplo) e números das casas ao lado', () => {
    const { container } = render(<Fretboard {...base({ frets: { from: 1, to: 15 }, fretMarkers: true })} />);
    const inlays = Array.from(container.querySelectorAll('[data-inlay]')).map((e) => e.getAttribute('data-inlay'));
    expect(inlays).toEqual(['3', '5', '7', '9', '12', '15']);
    expect(container.querySelectorAll('[data-inlay="12"] circle')).toHaveLength(2);
    const nums = Array.from(container.querySelectorAll('[data-fret-number]')).map((e) => e.textContent);
    expect(nums).toEqual(['1', '3', '5', '7', '9', '12', '15']);
  });

  it('fretMarkers no canhoto: números do outro lado do braço', () => {
    const props = { frets: { from: 1, to: 15 }, fretMarkers: true } as const;
    const right = render(<Fretboard {...base(props)} />).container;
    const left = render(<Fretboard {...base({ ...props, leftHanded: true })} />).container;
    const x = (c: HTMLElement) => Number(c.querySelector('[data-fret-number="5"]')!.getAttribute('x'));
    const lowString = (c: HTMLElement) => markerX(marker(c, 0));
    // destro: números à esquerda, junto da corda grave; canhoto: à direita, junto da grave também
    expect(x(right)).toBeLessThan(lowString(right));
    expect(x(left)).toBeGreaterThan(lowString(left));
  });

  it('fretMarkers fora da pestana: a 1ª casa vira "5ª" uma vez só', () => {
    const { container } = render(<Fretboard {...base({ frets: { from: 5, to: 9 }, fretMarkers: true })} />);
    const nums = Array.from(container.querySelectorAll('[data-fret-number]')).map((e) => e.textContent);
    expect(nums).toEqual(['5ª', '7', '9']);
    expect(container.textContent!.match(/5ª/g)).toHaveLength(1);
  });
});
