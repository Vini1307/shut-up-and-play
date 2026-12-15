import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NoteTrainer } from '../../../src/components/ear/NoteTrainer';
import { Fretboard } from '../../../src/components/fretboard/Fretboard';
import { useMicPitch, type MicState } from '../../../src/components/tuner/useMicPitch';
import { buildDeck } from '../../../src/quiz/noteTrainer';
import { makeRng } from '../../../src/quiz/rng';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';
import { midiToFreq, notePt, spellPitchClass, type PitchClass } from '../../../src/theory';

vi.mock('../../../src/components/tuner/useMicPitch', () => ({ useMicPitch: vi.fn() }));
// o braço de verdade, com as renderizações contadas
vi.mock('../../../src/components/fretboard/Fretboard', async (original) => {
  const actual = await original<typeof import('../../../src/components/fretboard/Fretboard')>();
  return { ...actual, Fretboard: vi.fn(actual.Fretboard) };
});

const SEED = 1_700_000_000_000;
const PATH = '/shut-up-and-play/treinador-de-notas/';
const visit = (search = '') => window.history.replaceState(null, '', PATH + search);

/** Microfone falso: o teste manda no estado e nas leituras. */
const mic = {
  set: (_s: MicState) => {},
  /** O `freq` segurado na tela: muda a cada quadro e renderiza o treinador. */
  setFreq: (_f: number | null) => {},
  read: undefined as ((freq: number | null, now: number) => void) | undefined,
  /** Estado em que o próximo `start()` cai. */
  next: 'ouvindo' as MicState,
  start: vi.fn(),
  stop: vi.fn(),
};

beforeEach(() => {
  localStorage.clear();
  $settings.set({ ...DEFAULT_SETTINGS });
  document.documentElement.removeAttribute('data-reduced-motion');
  vi.useFakeTimers();
  vi.setSystemTime(SEED);
  visit();
  mic.next = 'ouvindo';
  mic.start.mockReset().mockImplementation(async () => mic.set(mic.next));
  mic.stop.mockReset().mockImplementation(() => mic.set('idle'));
  vi.mocked(useMicPitch).mockImplementation((opts) => {
    const [state, setState] = useState<MicState>('idle');
    const [freq, setFreq] = useState<number | null>(null);
    mic.set = setState;
    mic.setFreq = setFreq;
    mic.read = opts?.onReading;
    return { state, freq, start: mic.start, stop: mic.stop };
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const deckOf = (set: 'naturais' | 'todas' = 'naturais') => buildDeck(set, 10, makeRng(SEED));
const natural = (pc: PitchClass) => notePt(spellPitchClass(pc, 'sharp'));
const button = (name: string) => screen.getByRole('button', { name });
const press = (name: string) => act(async () => fireEvent.click(button(name)));
const wait = (ms: number) => act(async () => vi.advanceTimersByTime(ms));
const status = () => screen.getByRole('status').textContent;
const group = (name: string) => within(screen.getByRole('group', { name }));
const SI: PitchClass = 11;
const START = 'Ativar microfone e começar';

/** Uma leitura por quadro, por `ms`, com o relógio andando junto. */
async function play(pc: number, ms = 160, cents = 0) {
  const freq = midiToFreq(48 + pc) * 2 ** (cents / 1200);
  await act(async () => {
    for (let t = 0; t <= ms; t += 16) {
      mic.read!(freq, performance.now());
      vi.advanceTimersByTime(16);
    }
  });
}
const silence = () => act(async () => mic.read!(null, performance.now()));
async function hit(pc: number, cents = 0) {
  await silence();
  await play(pc, 160, cents);
  await wait(800);
}
/** Uma nota que não é nenhuma destas. */
const other = (...pcs: number[]) => [0, 2, 4, 5, 7, 9, 11].find((pc) => !pcs.includes(pc))! as PitchClass;

describe('NoteTrainer: opções e início', () => {
  it('servidor e 1ª renderização no padrão, mesmo com parâmetros na URL', () => {
    const plain = renderToString(<NoteTrainer />);
    visit('?notas=todas&tempo=6');
    expect(renderToString(<NoteTrainer />)).toBe(plain);
    expect(plain).toContain(START);
    expect(plain).toContain('O som do microfone é analisado no seu aparelho e não sai dele.');
  });

  it('as opções vão para a URL e são lidas dela', async () => {
    render(<NoteTrainer />);
    await act(async () => fireEvent.click(group('Notas').getByRole('button', { name: 'Com ♯ e ♭' })));
    expect(window.location.search).toBe('?notas=todas');
    await act(async () => fireEvent.click(group('Tempo por nota').getByRole('button', { name: '6 s' })));
    expect(window.location.search).toBe('?notas=todas&tempo=6');
    cleanup();
    render(<NoteTrainer />);
    expect(button('Com ♯ e ♭').getAttribute('aria-pressed')).toBe('true');
    expect(button('6 s').getAttribute('aria-pressed')).toBe('true');
    expect(mic.start).not.toHaveBeenCalled();
  });

  it('parâmetro inválido some da URL', () => {
    visit('?notas=xis&tempo=7');
    render(<NoteTrainer />);
    expect(window.location.search).toBe('');
    expect(button('Naturais').getAttribute('aria-pressed')).toBe('true');
    expect(button('Sem tempo').getAttribute('aria-pressed')).toBe('true');
  });

  it('a rodada só começa com o microfone ouvindo', async () => {
    mic.next = 'pedindo';
    render(<NoteTrainer />);
    await press(START);
    expect(screen.queryByText(/^Nota 1/)).toBeNull();
    expect(button(START).getAttribute('aria-disabled')).toBe('true');
    await press(START);
    expect(mic.start).toHaveBeenCalledTimes(1);
    await act(async () => mic.set('ouvindo'));
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
    expect(status()).toBe(`Nota 1 de 10: ${natural(deckOf()[0]!)}`);
  });

  it('microfone negado: mensagem do afinador e "Tentar de novo"', async () => {
    mic.next = 'negado';
    render(<NoteTrainer />);
    await press(START);
    expect(screen.getByRole('alert').textContent).toContain('O navegador bloqueou o microfone.');
    mic.next = 'ouvindo';
    await press('Tentar de novo');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
  });

  it('mudar opção no meio descarta a rodada e desliga o microfone; clicar na atual não faz nada', async () => {
    render(<NoteTrainer />);
    await press(START);
    await press('Naturais');
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
    expect(mic.stop).not.toHaveBeenCalled();
    await press('10 s');
    expect(screen.queryByText(/^Nota 1/)).toBeNull();
    expect(mic.stop).toHaveBeenCalledTimes(1);
    expect(button(START)).toBeTruthy();
  });
});

describe('NoteTrainer: rodada', () => {
  it('acerto mostra "Certo! ✓" por 800 ms e avança', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await play(deck[0]!);
    expect(status()).toBe('Certo! ✓');
    await wait(700);
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
    await wait(100);
    expect(screen.getByText('Nota 2 de 10')).toBeTruthy();
    expect(status()).toBe(`Nota 2 de 10: ${natural(deck[1]!)}`);
  });

  it('nota errada informa e não avança; a anterior ainda soando não informa', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await play(deck[0]!, 1200); // segue soando pela pausa e pela nota 2
    expect(screen.getByText('Nota 2 de 10')).toBeTruthy();
    expect(screen.queryByText(/^Você tocou/)).toBeNull();
    const wrong = other(deck[0]!, deck[1]!);
    await play(wrong);
    expect(screen.getByText(`Você tocou ${natural(wrong)}`)).toBeTruthy();
    await wait(3000);
    expect(screen.getByText('Nota 2 de 10')).toBeTruthy();
  });

  it('notas pretas: símbolo e nome com as duas grafias', async () => {
    visit('?notas=todas');
    const deck = deckOf('todas');
    const i = deck.indexOf(6);
    render(<NoteTrainer />);
    await press(START);
    expect(i).toBeGreaterThanOrEqual(0);
    for (let n = 0; n < i; n++) await press('Pular');
    expect(screen.getByText('F♯/G♭')).toBeTruthy();
    expect(screen.getByText('Fá sustenido ou Sol bemol')).toBeTruthy();
  });

  it('pular conta como não acerto; o fim mostra o placar, as que faltaram uma vez e desliga', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    for (const [i, pc] of deck.entries()) {
      if (i === 0 || i === 1) await press('Pular');
      else await hit(pc);
    }
    expect(status()).toBe('Você acertou 8 de 10');
    expect(screen.getByText('Com ajuda do braço: 0')).toBeTruthy();
    const missed = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(missed).toEqual([natural(deck[0]!), natural(deck[1]!)]);
    expect(mic.stop).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button('Nova rodada'));
    await press('Nova rodada');
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
  });

  it('tudo pulado: cada nota aparece uma vez só na lista', async () => {
    render(<NoteTrainer />);
    await press(START);
    for (let i = 0; i < 10; i++) await press('Pular');
    expect(status()).toBe('Você acertou 0 de 10');
    expect(screen.getAllByRole('listitem')).toHaveLength(7);
  });

  it('"Pular" na pausa do acerto não faz nada e a nota conta uma vez', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await play(deck[0]!, 400);
    await press('Pular');
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
    await wait(800);
    expect(screen.getByText('Nota 2 de 10')).toBeTruthy();
    for (let i = 1; i < 10; i++) await press('Pular');
    expect(status()).toBe('Você acertou 1 de 10');
  });

  it('o braço mostra a nota até a casa 12, conta como ajuda e fecha na próxima', async () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: 'drop-d', leftHanded: true });
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await press('Mostrar no braço');
    const board = screen.getByRole('img');
    const strings = [38, 45, 50, 55, 59, 64];
    const want = strings.flatMap((open, s) =>
      Array.from({ length: 13 }, (_, f) => f)
        .filter((f) => (open + f) % 12 === deck[0])
        .map((f) => `${s}-${f}`),
    );
    const got = [...board.querySelectorAll('g[data-string]')].map(
      (g) => `${g.getAttribute('data-string')}-${g.getAttribute('data-fret')}`,
    );
    expect(got.sort()).toEqual(want.sort());
    // canhoto: a corda grave fica à direita
    const lines = [...board.querySelectorAll('[data-role="string"]')];
    expect(Number(lines[0]!.getAttribute('x1'))).toBeGreaterThan(Number(lines[5]!.getAttribute('x1')));
    await press('Mostrar no braço'); // fechar não desfaz a ajuda
    expect(screen.queryByRole('img')).toBeNull();
    await press('Mostrar no braço');
    await hit(deck[0]!);
    expect(screen.queryByRole('img')).toBeNull();
    await press('Mostrar no braço'); // ajuda numa nota pulada não conta
    for (let i = 1; i < 10; i++) await press('Pular');
    expect(screen.getByText('Com ajuda do braço: 1')).toBeTruthy();
  });

  it('7 cordas: o braço mostra as posições da afinação, com a corda a mais', async () => {
    $settings.set({ ...DEFAULT_SETTINGS, tuning: '7-cordas-padrao' });
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    for (let i = 0; i < deck.indexOf(SI); i++) await press('Pular');
    await press('Mostrar no braço');
    const got = [...screen.getByRole('img').querySelectorAll('g[data-string]')].map(
      (g) => `${g.getAttribute('data-string')}-${g.getAttribute('data-fret')}`,
    );
    // B E A D G B E: Si solto e na 12 nas duas cordas Si; 7ª nas Mi, 2ª na Lá, 9ª na Ré, 4ª na Sol
    expect(got.sort()).toEqual(['0-0', '0-12', '1-7', '2-2', '3-9', '4-4', '5-0', '5-12', '6-7']);
  });

  it('o braço aberto não renderiza de novo a cada quadro do microfone', async () => {
    render(<NoteTrainer />);
    await press(START);
    await press('Mostrar no braço');
    const boards = vi.mocked(Fretboard).mock.calls.length;
    const trainers = vi.mocked(useMicPitch).mock.calls.length;
    for (let i = 1; i <= 5; i++) await act(async () => mic.setFreq(110 + i));
    expect(vi.mocked(useMicPitch).mock.calls.length).toBe(trainers + 5);
    expect(vi.mocked(Fretboard).mock.calls.length).toBe(boards);
  });

  it.each(['Parar', '10 s'])('"%s" na pausa do acerto: a rodada nova não avança antes da hora', async (how) => {
    render(<NoteTrainer />);
    await press(START);
    await play(deckOf()[0]!);
    expect(status()).toBe('Certo! ✓');
    await press(how);
    await press(START);
    const first = status();
    expect(first).toMatch(/^Nota 1 de 10: /);
    await wait(2000);
    expect(status()).toBe(first);
  });

  it('abrir o braço depois do acerto não conta como ajuda', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await play(deck[0]!);
    await press('Mostrar no braço');
    await wait(800);
    for (let i = 1; i < 10; i++) await press('Pular');
    expect(screen.getByText('Com ajuda do braço: 0')).toBeTruthy();
  });

  it('3 acertos a mais de 30 cents: avisa e liga para o afinador', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await hit(deck[0]!, 35);
    await hit(deck[1]!, -35);
    await hit(deck[2]!, 25);
    expect(screen.queryByText(/desafinada/)).toBeNull();
    await hit(deck[3]!, 35);
    expect(screen.getByText(/Sua guitarra parece desafinada\./)).toBeTruthy();
    expect(screen.getByRole('link').getAttribute('href')).toBe('/shut-up-and-play/afinador/');
  });

  it('"Parar" desliga o microfone e volta ao começo', async () => {
    render(<NoteTrainer />);
    await press(START);
    await press('Parar');
    expect(mic.stop).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(button(START));
    expect(status()).toBe('');
  });

  it('usa o Lá de referência da pessoa', async () => {
    $settings.set({ ...DEFAULT_SETTINGS, a4: 432 });
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    // 48 cents acima em 440 já é a nota de cima em 432; 48 abaixo ainda é a certa (−16)
    await play(deck[0]!, 160, 48);
    expect(status()).not.toContain('Certo!');
    await play(deck[0]!, 160, -48);
    expect(status()).toBe('Certo! ✓');
  });

  it('desmontar no meio dos 800 ms não gera erro', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const deck = deckOf();
    const { unmount } = render(<NoteTrainer />);
    await press(START);
    await play(deck[0]!);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
    await wait(2000);
    expect(error).not.toHaveBeenCalled();
  });
});

describe('NoteTrainer: tempo', () => {
  beforeEach(() => visit('?tempo=4'));

  it('o prazo estoura, mostra a nota por 1500 ms e avança sem contar acerto', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    expect(screen.getByRole('timer').textContent).toBe('Tempo: 4 s');
    await wait(1100);
    expect(screen.getByRole('timer').textContent).toBe('Tempo: 3 s');
    expect(status()).toBe(`Nota 1 de 10: ${natural(deck[0]!)}`);
    await wait(2900);
    expect(status()).toBe(`Era ${natural(deck[0]!)}`);
    // acertar ou pular na pausa não muda nada
    await play(deck[0]!);
    await press('Pular');
    expect(status()).toBe(`Era ${natural(deck[0]!)}`);
    await wait(1400);
    expect(screen.getByText('Nota 2 de 10')).toBeTruthy();
    expect(screen.getByRole('timer').textContent).toBe('Tempo: 4 s');
    for (let i = 1; i < 10; i++) await press('Pular');
    expect(status()).toBe('Você acertou 0 de 10');
  });

  it('acerto antes do prazo cancela o relógio: a nota conta uma vez', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await wait(3800);
    await play(deck[0]!, 160);
    expect(status()).toBe('Certo! ✓');
    await wait(600);
    expect(status()).toBe('Certo! ✓');
    await wait(200);
    expect(status()).toBe(`Nota 2 de 10: ${natural(deck[1]!)}`);
  });

  it('sem tempo não há relógio nem pista', async () => {
    visit('');
    const { container } = render(<NoteTrainer />);
    await press(START);
    expect(screen.queryByRole('timer')).toBeNull();
    expect(container.querySelector('[data-track]')).toBeNull();
    await wait(60_000);
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
  });

  it('a nota cai pela pista; com movimento reduzido só o número', async () => {
    const { container } = render(<NoteTrainer />);
    await press(START);
    const track = container.querySelector<HTMLElement>('[data-track]')!;
    expect(track.style.getPropertyValue('--fall')).toBe('4s');
    expect(track.getAttribute('data-track')).toBe('playing');
    cleanup();
    document.documentElement.setAttribute('data-reduced-motion', 'true');
    const reduced = render(<NoteTrainer />);
    await press(START);
    expect(reduced.container.querySelector('[data-track]')).toBeNull();
    expect(screen.getByRole('timer').textContent).toBe('Tempo: 4 s');
  });

  it('microfone cai: o relógio para; "Continuar" retoma a mesma nota com o prazo cheio', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await press('Pular');
    await press('Mostrar no braço');
    await wait(3000);
    await act(async () => mic.set('idle'));
    expect(status()).toBe('Microfone parado.');
    expect(document.activeElement).toBe(button('Continuar'));
    await wait(10_000);
    expect(status()).toBe('Microfone parado.');
    await press('Continuar');
    expect(mic.start).toHaveBeenCalledTimes(2);
    expect(status()).toBe(`Nota 2 de 10: ${natural(deck[1]!)}`);
    await wait(3800);
    expect(status()).toBe(`Nota 2 de 10: ${natural(deck[1]!)}`);
    // a ajuda do braço vale para a nota, não para a tentativa
    await play(deck[1]!, 160);
    await wait(800);
    for (let i = 2; i < 10; i++) await press('Pular');
    expect(screen.getByText('Com ajuda do braço: 1')).toBeTruthy();
  });

  it('erro no meio da rodada: mensagem do erro e "Continuar"', async () => {
    render(<NoteTrainer />);
    await press(START);
    await act(async () => mic.set('erro'));
    expect(status()).toBe('Microfone parado.');
    expect(screen.getByRole('alert').textContent).toBe('Não foi possível usar o microfone.');
    mic.next = 'negado';
    await press('Continuar');
    expect(status()).toBe('Microfone parado.');
    expect(screen.getByRole('alert').textContent).toContain('O navegador bloqueou o microfone.');
    mic.next = 'ouvindo';
    await press('Continuar');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByText('Nota 1 de 10')).toBeTruthy();
  });

  it('microfone cai na pausa do acerto: a nota já contou e "Continuar" vai para a próxima', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    await play(deck[0]!);
    await act(async () => mic.set('idle'));
    await wait(5000);
    expect(status()).toBe('Microfone parado.');
    await press('Continuar');
    expect(status()).toBe(`Nota 2 de 10: ${natural(deck[1]!)}`);
    for (let i = 1; i < 10; i++) await press('Pular');
    expect(status()).toBe('Você acertou 1 de 10');
  });

  it('microfone cai na pausa da última nota: a rodada termina', async () => {
    const deck = deckOf();
    render(<NoteTrainer />);
    await press(START);
    for (let i = 0; i < 9; i++) await press('Pular');
    await play(deck[9]!);
    await act(async () => mic.set('erro'));
    expect(status()).toBe('Você acertou 1 de 10');
    expect(screen.queryByRole('alert')).toBeNull();
    expect(button('Nova rodada')).toBeTruthy();
  });
});

describe('NoteTrainer: a rodada inteira na tela', () => {
  const scroll = vi.fn();
  let covered = true;
  beforeEach(() => {
    scroll.mockReset();
    covered = true;
    Element.prototype.scrollIntoView = scroll;
    // sem layout no jsdom: "descoberto" devolve quem está sendo conferido (contador ou botões)
    document.elementFromPoint = () => null;
    vi.spyOn(Node.prototype, 'contains').mockImplementation(() => !covered);
  });
  afterEach(() => {
    delete (Element.prototype as Partial<Element>).scrollIntoView;
    delete (document as Partial<Document>).elementFromPoint;
  });

  it('fora da tela: rola até ela no começo e foca sem rolar de novo', async () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    render(<NoteTrainer />);
    await press(START);
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('já na tela não rola a cada nota; tapada depois, rola na nota seguinte e ao retomar', async () => {
    covered = false;
    render(<NoteTrainer />);
    await press(START);
    await press('Pular');
    expect(scroll).not.toHaveBeenCalled();
    covered = true;
    await press('Pular');
    expect(scroll).toHaveBeenCalledTimes(1);
    await act(async () => mic.set('erro'));
    await press('Continuar');
    expect(scroll).toHaveBeenCalledTimes(2);
  });
});
