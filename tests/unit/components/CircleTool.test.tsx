import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CircleTool } from '../../../src/components/circle/CircleTool';
import { circleSearch } from '../../../src/lib/circleParams';
import { readProgressionState, type ProgressionState } from '../../../src/lib/progressionState';
import { scaleTitle } from '../../../src/lib/scaleRoutes';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';
import { ROOTS, keyTonics, notePt, parseNote, toPitchClass } from '../../../src/theory';

const PATH = '/shut-up-and-play/ciclo-das-quintas/';
const visit = (search = '') => window.history.replaceState(null, '', PATH + search);

const radios = () => screen.getAllByRole('radio');
const radio = (name: RegExp) => screen.getByRole('radio', { name });
const checked = () => radios().filter((r) => r.getAttribute('aria-checked') === 'true');
const checkedName = () => checked()[0]!.getAttribute('aria-label');
const keyName = () => screen.getByTestId('tom').textContent;
const angle = () => screen.getByTestId('giro').style.transform;
/** O ciclo e os 24 rótulos giram juntos: ou todos animam, ou nenhum. */
const animated = () => {
  const turns = [...screen.getByRole('radiogroup').querySelectorAll('[data-animate]')];
  expect(turns).toHaveLength(25);
  return [...new Set(turns.map((t) => t.getAttribute('data-animate')))];
};
const arrow = (key: string) => fireEvent.keyDown(document.activeElement!, { key });

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  visit();
});
afterEach(cleanup);

describe('CircleTool', () => {
  it('SSR: sai em Dó maior, sem ler a URL', () => {
    visit('?tom=la');
    const html = renderToString(<CircleTool />);
    expect(html).toContain('Dó maior (C)');
    expect(html.match(/role="radio"/g)).toHaveLength(24);
  });

  it('abre em Dó maior, com 24 rádios e uma parada de Tab', () => {
    render(<CircleTool />);
    expect(keyName()).toBe('Dó maior (C)');
    expect(screen.getByText('Nenhum sustenido nem bemol')).toBeTruthy();
    expect(radios()).toHaveLength(24);
    expect(checked()).toHaveLength(1);
    expect(radios().filter((r) => r.getAttribute('tabindex') === '0')).toEqual(checked());
    expect(window.location.search).toBe('');
  });

  it('clicar em Lá maior atualiza armadura, relativa, rótulos e URL', () => {
    render(<CircleTool />);
    fireEvent.click(radio(/^Lá maior/));
    expect(keyName()).toBe('Lá maior (A)');
    expect(screen.getByText('3 sustenidos: Fá♯, Dó♯ e Sol♯')).toBeTruthy();
    expect(screen.getByText('A relativa menor é Fá♯ menor: as mesmas notas, com outra tônica.')).toBeTruthy();
    expect(checkedName()).toBe('Lá maior, 3 sustenidos, grau I');
    expect(radio(/^Mi maior/).getAttribute('aria-label')).toBe('Mi maior, 4 sustenidos, grau V');
    expect(radio(/^Dó maior/).getAttribute('aria-label')).toBe('Dó maior, nenhum sustenido nem bemol');
    expect(screen.getByText(/lado a lado no ciclo/).textContent).toContain('O vii° (G♯dim) fica de fora');
    expect(window.location.search).toBe('?tom=la');
  });

  it('"Ir para" a relativa fica na mesma posição, sem girar', () => {
    visit('?tom=la');
    render(<CircleTool />);
    const before = angle();
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Fá♯ menor' }));
    expect(checkedName()).toBe('Fá♯ menor, 3 sustenidos, grau i');
    expect(angle()).toBe(before);
    expect(screen.getByText('A relativa maior é Lá maior: as mesmas notas, com outra tônica.')).toBeTruthy();
    expect(screen.getByText(/lado a lado no ciclo/).textContent).toContain('O ii° (G♯dim) fica de fora');
    expect(window.location.search).toBe('?tom=fa-sustenido&modo=menor');
  });

  it('"Escrever como" troca a grafia sem girar', () => {
    visit('?tom=fa-sustenido');
    render(<CircleTool />);
    const before = angle();
    expect(screen.getByText(/^6 sustenidos: /)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Escrever como Sol♭ maior' }));
    expect(screen.getByText('6 bemóis: Si♭, Mi♭, Lá♭, Ré♭, Sol♭ e Dó♭')).toBeTruthy();
    expect(angle()).toBe(before);
    expect(screen.getByRole('button', { name: 'Escrever como Fá♯ maior' })).toBeTruthy();
  });

  it('sem outra grafia, não há botão "Escrever como"', () => {
    render(<CircleTool />);
    expect(screen.queryByRole('button', { name: /Escrever como/ })).toBeNull();
  });

  it('as setas andam no anel e trocam de anel, com o foco junto', () => {
    render(<CircleTool />);
    checked()[0]!.focus();
    const steps: [string, RegExp][] = [
      ['ArrowRight', /^Sol maior/],
      ['ArrowLeft', /^Dó maior/],
      ['ArrowLeft', /^Fá maior/],
      ['ArrowRight', /^Dó maior/],
      ['ArrowUp', /^Dó maior/],
      ['ArrowDown', /^Lá menor/],
      ['ArrowRight', /^Mi menor/],
      ['ArrowUp', /^Sol maior/],
    ];
    for (const [key, name] of steps) {
      expect(arrow(key), key).toBe(false); // a página não rola junto
      expect(checkedName()).toMatch(name);
      expect(document.activeElement).toBe(checked()[0]);
      expect(document.activeElement!.getAttribute('tabindex')).toBe('0');
    }
  });

  it('de Fá, a seta → fecha a volta e vai para Dó', () => {
    visit('?tom=fa');
    render(<CircleTool />);
    checked()[0]!.focus();
    arrow('ArrowRight');
    expect(checkedName()).toMatch(/^Dó maior/);
    expect(document.activeElement).toBe(checked()[0]);
    expect(angle()).toBe('rotate(0deg)');
    expect(window.location.search).toBe('');
  });

  it('em Sol♭ maior, os vizinhos aparecem em bemol, no rótulo e no nome', () => {
    visit('?tom=sol-bemol');
    render(<CircleTool />);
    const chords = radios().filter((r) => r.getAttribute('data-chord') === 'true');
    const shown = chords.map((r) => [...r.querySelectorAll('text')].map((t) => t.textContent).join(' '));
    expect(shown.sort()).toEqual(['A♭m ii', 'B♭m iii', 'C♭ IV', 'D♭ V', 'E♭m vi', 'G♭ I']);
    expect(radio(/grau IV$/).getAttribute('aria-label')).toBe('Dó♭ maior, 7 bemóis, grau IV');
  });

  it('atalhos do navegador com Alt passam direto', () => {
    render(<CircleTool />);
    checked()[0]!.focus();
    expect(fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft', altKey: true })).toBe(true);
    expect(keyName()).toBe('Dó maior (C)');
  });

  it.each(['Enter', ' '])('"%s" escolhe o setor focado', (key) => {
    render(<CircleTool />);
    fireEvent.keyDown(radio(/^Ré maior/), { key });
    expect(keyName()).toBe('Ré maior (D)');
  });

  it('de Fá para Dó gira só 30°', () => {
    visit('?tom=fa');
    render(<CircleTool />);
    expect(angle()).toBe('rotate(30deg)');
    fireEvent.click(radio(/^Dó maior/));
    expect(angle()).toBe('rotate(0deg)');
  });

  it('abrir um link não anima; a primeira escolha, sim', () => {
    visit('?tom=mi-bemol&modo=menor');
    render(<CircleTool />);
    expect(keyName()).toBe('Mi♭ menor (E♭m)');
    expect(animated()).toEqual(['false']);
    fireEvent.click(radio(/^Dó maior/));
    expect(animated()).toEqual(['true']);
  });

  it('link inválido cai em Dó maior; trocar de tom mantém os parâmetros de fora', () => {
    visit('?tom=xx&utm=x');
    render(<CircleTool />);
    expect(keyName()).toBe('Dó maior (C)');
    expect(window.location.search).toBe('?utm=x');
    fireEvent.click(radio(/^Sol maior/));
    expect(window.location.search).toBe('?tom=sol&utm=x');
  });

  it('o nome do setor diz as duas grafias, ou o tom para onde o clique leva', () => {
    render(<CircleTool />);
    expect(radio(/^Fá♯ maior/).getAttribute('aria-label')).toBe(
      'Fá♯ maior, 6 sustenidos, ou Sol♭ maior, 6 bemóis',
    );
    cleanup();
    visit('?tom=do-sustenido');
    render(<CircleTool />);
    const fifth = radio(/grau V$/);
    expect(fifth.getAttribute('aria-label')).toBe('Sol♯ maior (Lá♭ maior), 4 bemóis, grau V');
    fireEvent.click(fifth);
    expect(keyName()).toBe('Lá♭ maior (A♭)');
  });

  // um teste por tom: os 30 juntos passam do tempo limite com a máquina ocupada
  const KEYS = (['maior', 'menor'] as const).flatMap((mode) =>
    keyTonics(mode).map((tonic) => ({ tonic, mode, name: `${notePt(tonic)} ${mode}` })),
  );
  it.each(KEYS)('$name: montador canônico com o tom e o modo, e escala na grafia da página', ({ tonic, mode }) => {
    const fallback: ProgressionState = { tonic: parseNote('C')!, mode: 'maior', bars: [['I']], bpm: 80 };
    const progressions = {
      maior: ['I-IV-V-I', 'I-V-vi-IV', 'ii7-V7-I7M-I7M'],
      menor: ['i-iv-v-i', 'i-VI-III-VII', 'i-VII-VI-VII'],
    };
    visit(circleSearch({ tonic, mode }));
    render(<CircleTool />);
    const hrefs = screen.getAllByRole('link').map((a) => new URL(a.getAttribute('href')!, 'http://x'));
    const builder = hrefs.filter((h) => h.pathname.endsWith('/campo-harmonico/'));
    expect(builder.map((h) => h.searchParams.get('p'))).toEqual(progressions[mode]);
    for (const h of builder) {
      const { state, canonicalSearch } = readProgressionState(h.search, fallback);
      expect(canonicalSearch).toBeNull();
      expect(state).toMatchObject({ tonic, mode, bpm: 80 });
    }
    const root = ROOTS.find((r) => toPitchClass(r.note) === toPitchClass(tonic))!;
    const scale = screen.getByRole('link', { name: /^Ver a escala de / });
    expect(scale.getAttribute('href')).toMatch(new RegExp(`/escalas/${root.slug}/${mode}/$`));
    expect(scale.textContent).toBe(`Ver a escala de ${scaleTitle(root.note, mode)}`);
  });
});
