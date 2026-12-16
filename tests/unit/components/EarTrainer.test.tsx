import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes } from '../../../src/audio/engine';
import { EarTrainer } from '../../../src/components/ear/EarTrainer';
import { DEFAULT_EAR, earItemIds, type EarOptions } from '../../../src/lib/earTraining';
import { buildEarQuiz, earOptionLabel } from '../../../src/quiz/ear';
import { makeRng } from '../../../src/quiz/rng';
import type { QuizQuestion } from '../../../src/quiz/types';
import { $progress } from '../../../src/stores/progress';
import { DEFAULT_SETTINGS, $settings } from '../../../src/stores/settings';
import { watchStorage } from '../fixtures/storage';
import { midisOf } from '../quiz/audio';

// Nada toca no teste: o motor vira um espião.
vi.mock('../../../src/audio/engine', () => ({
  playNotes: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

type Result = Awaited<ReturnType<typeof playNotes>>;

const SEED = 1_700_000_000_000;
const PATH = '/shut-up-and-play/ouvido/';
const AUDIO_WARNING = 'Não deu para tocar o som. Tente de novo.';
const visit = (search = '') => window.history.replaceState(null, '', PATH + search);

beforeEach(() => {
  localStorage.clear();
  $progress.set({ criteria: {}, quizzes: {} });
  $settings.set({ ...DEFAULT_SETTINGS });
  vi.mocked(playNotes).mockReset();
  vi.mocked(playNotes).mockImplementation(async () => ({ ok: true }));
  vi.spyOn(Date, 'now').mockReturnValue(SEED);
  visit();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const expected = (o: Partial<EarOptions> = {}) => buildEarQuiz({ ...DEFAULT_EAR, ...o }, 10, makeRng(SEED));
const labelOf = (q: QuizQuestion, value: string) => q.options.find((o) => o.value === value)!.label;
const wrongOf = (q: QuizQuestion) => q.options.find((o) => o.value !== q.answer)!;
const group = (name: string) => within(screen.getByRole('group', { name }));
/** Os botões do `<details>` (fechado): o grupo entra na busca mesmo escondido. */
const items = () => within(screen.getByRole('group', { name: 'Escolher um por um', hidden: true }));
const item = (name: string) => items().getByRole('button', { name, hidden: true });
const pressed = (el: HTMLElement) => el.getAttribute('aria-pressed') === 'true';
/** Opção de resposta da rodada (os botões da seleção têm `aria-pressed`, estes não). */
const option = (label: string) =>
  screen
    .getAllByRole('button', { name: label })
    .find((b) => !b.hasAttribute('aria-pressed')) as HTMLButtonElement;

const press = (el: HTMLElement) => act(async () => fireEvent.click(el));
const click = (name: string | RegExp) => press(screen.getByRole('button', { name }));

function pending() {
  let resolve!: (r: Result) => void;
  const promise = new Promise<Result>((r) => (resolve = r));
  return { promise, resolve };
}

async function answer(qs: QuizQuestion[], correct: (i: number) => boolean) {
  for (const [i, q] of qs.entries()) {
    await press(option(correct(i) ? labelOf(q, q.answer) : wrongOf(q).label));
    await click(/^(Próxima|Ver resultado)$/);
  }
}

describe('EarTrainer: seleção e URL', () => {
  it('o servidor e a 1ª renderização saem no padrão, mesmo com parâmetros na URL', () => {
    const plain = renderToString(<EarTrainer />);
    visit('?modo=acordes');
    expect(renderToString(<EarTrainer />)).toBe(plain);
    expect(plain).toContain('Começar rodada');
    expect(plain).toContain('Como tocar');
  });

  it('modo, preset e som vão para a URL', async () => {
    render(<EarTrainer />);
    expect(pressed(group('Conjuntos').getByRole('button', { name: '5ª e 8ª' }))).toBe(true);
    await press(group('Conjuntos').getByRole('button', { name: '3ª menor e 3ª maior' }));
    expect(window.location.search).toBe('?itens=terca-menor,terca-maior');
    expect(pressed(group('Conjuntos').getByRole('button', { name: '3ª menor e 3ª maior' }))).toBe(true);
    expect(pressed(group('Conjuntos').getByRole('button', { name: '5ª e 8ª' }))).toBe(false);
    await press(group('Como tocar').getByRole('button', { name: 'Juntas' }));
    expect(window.location.search).toBe('?itens=terca-menor,terca-maior&som=juntas');
    await press(group('O que treinar').getByRole('button', { name: 'Acordes' }));
    expect(window.location.search).toBe('?modo=acordes');
    expect(screen.queryByRole('group', { name: 'Como tocar' })).toBeNull();
    expect(pressed(group('Conjuntos').getByRole('button', { name: 'Maior e menor' }))).toBe(true);
    await press(group('O que treinar').getByRole('button', { name: 'Intervalos' }));
    expect(window.location.search).toBe('');
  });

  it('URL válida é lida ao montar', async () => {
    visit('?itens=terca-menor,oitava&som=descendo');
    render(<EarTrainer />);
    expect(window.location.search).toBe('?itens=terca-menor,oitava&som=descendo');
    expect(pressed(group('Como tocar').getByRole('button', { name: 'Descendo' }))).toBe(true);
    expect(pressed(item('Terça menor'))).toBe(true);
    expect(pressed(item('Oitava'))).toBe(true);
    expect(pressed(item('Quinta justa'))).toBe(false);
    // nenhum conjunto pronto é igual à seleção
    for (const b of group('Conjuntos').getAllByRole('button')) expect(pressed(b)).toBe(false);
    const [q] = expected({ items: ['terca-menor', 'oitava'], sound: 'descendo' });
    await click('Começar rodada');
    expect(playNotes).toHaveBeenCalledWith(midisOf(q!.audio), q!.audio!.mode);
  });

  it('URL inválida cai no padrão e é reescrita', () => {
    visit('?modo=xyz&itens=nada&som=alto');
    render(<EarTrainer />);
    expect(window.location.search).toBe('');
    expect(pressed(group('O que treinar').getByRole('button', { name: 'Intervalos' }))).toBe(true);
  });

  it('não dá para ficar com 1 item só', async () => {
    render(<EarTrainer />);
    const fifth = item('Quinta justa');
    expect(fifth.getAttribute('aria-disabled')).toBe('true');
    const hint = document.getElementById(fifth.getAttribute('aria-describedby')!);
    expect(hint!.textContent).toBe('Escolha pelo menos 2.');
    expect(item('Terça maior').getAttribute('aria-disabled')).toBeNull();
    await press(fifth);
    expect(pressed(fifth)).toBe(true);
    expect(window.location.search).toBe('');
    await press(item('Terça maior'));
    expect(window.location.search).toBe('?itens=terca-maior,quinta-justa,oitava');
    expect(fifth.getAttribute('aria-disabled')).toBeNull();
    expect(screen.queryByText('Escolha pelo menos 2.')).toBeNull();
    await press(fifth);
    expect(window.location.search).toBe('?itens=terca-maior,oitava');
  });

  it('clicar no que já está escolhido não muda nada nem descarta a rodada', async () => {
    visit('?modo=acordes&itens=maior,m7');
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(group('O que treinar').getByRole('button', { name: 'Acordes' }));
    expect(window.location.search).toBe('?modo=acordes&itens=maior,m7');
    expect(screen.getByText('Pergunta 1 de 10')).toBeTruthy();
  });

  it('no iPhone mostra o aviso do modo silencioso até "Entendi"', async () => {
    vi.stubGlobal('navigator', {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
      platform: 'iPhone',
      maxTouchPoints: 5,
    });
    render(<EarTrainer />);
    expect(screen.getByText('No iPhone, desligue o modo silencioso para ouvir.')).toBeTruthy();
    await click('Entendi');
    expect(screen.queryByText('No iPhone, desligue o modo silencioso para ouvir.')).toBeNull();
    expect($settings.get().iosNoticeDismissed).toBe(true);
  });
});

describe('EarTrainer: rodada', () => {
  it('trocar opção no meio descarta a rodada; o som atrasado da antiga não libera nada', async () => {
    const old = pending();
    const fresh = pending();
    // o motor agrupa: o pedido da rodada nova, feito com o antigo em voo, recebe a MESMA promessa
    vi.mocked(playNotes)
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(old.promise)
      .mockReturnValueOnce(fresh.promise);
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(group('Como tocar').getByRole('button', { name: 'Descendo' }));
    expect(screen.queryByText(/^Pergunta/)).toBeNull();
    await click('Começar rodada');
    const [q] = expected({ sound: 'descendo' });
    expect(playNotes).toHaveBeenCalledTimes(2);
    await act(async () => old.resolve({ ok: true }));
    expect(playNotes).toHaveBeenCalledTimes(3);
    expect(vi.mocked(playNotes).mock.calls[2]).toEqual([midisOf(q!.audio), q!.audio!.mode]);
    expect(option(q!.options[0]!.label).disabled).toBe(true);
    await act(async () => fresh.resolve({ ok: true }));
    expect(option(q!.options[0]!.label).disabled).toBe(false);
  });

  it('o som que termina depois da troca não mexe na tela inicial', async () => {
    const old = pending();
    vi.mocked(playNotes).mockReturnValueOnce(old.promise);
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(group('Conjuntos').getByRole('button', { name: 'Todos' }));
    await act(async () => old.resolve({ ok: false, reason: 'load-failed' }));
    expect(screen.getByRole('button', { name: 'Começar rodada' })).toBeTruthy();
    expect(screen.queryByText(AUDIO_WARNING)).toBeNull();
    expect(playNotes).toHaveBeenCalledTimes(1);
  });

  it('o erro mostra os dois botões de comparar, cada um com as suas notas', async () => {
    const [q] = expected();
    const wrong = wrongOf(q!);
    render(<EarTrainer />);
    await click('Começar rodada');
    expect(screen.queryByRole('button', { name: /^Ouvir a / })).toBeNull();
    await press(option(wrong.label));
    const next = screen.getByRole('button', { name: 'Próxima' });
    expect(document.activeElement).toBe(next);
    const mine = screen.getByRole('button', { name: `Ouvir a sua resposta: ${wrong.label}` });
    const right = screen.getByRole('button', { name: `Ouvir a certa: ${labelOf(q!, q!.answer)}` });
    // o clique do mouse não tira o foco de "Próxima"
    expect(fireEvent.mouseDown(mine)).toBe(false);
    await press(mine);
    const mineAudio = q!.optionAudio![wrong.value]!;
    expect(vi.mocked(playNotes).mock.lastCall).toEqual([midisOf(mineAudio), mineAudio.mode]);
    await press(right);
    const rightAudio = q!.optionAudio![q!.answer]!;
    expect(vi.mocked(playNotes).mock.lastCall).toEqual([midisOf(rightAudio), rightAudio.mode]);
    expect(playNotes).toHaveBeenCalledTimes(3);
    expect(document.activeElement).toBe(next);
    expect(screen.getByText(`Era ${labelOf(q!, q!.answer)}`)).toBeTruthy();
  });

  it('resposta certa não mostra os botões de comparar', async () => {
    const [q] = expected();
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(option(labelOf(q!, q!.answer)));
    expect(screen.getByText('Certo!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Ouvir a / })).toBeNull();
  });

  it('comparação ainda carregando não libera nem falha a pergunta seguinte', async () => {
    const qs = expected();
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(option(wrongOf(qs[0]!).label));
    const comparison = pending();
    const second = pending();
    vi.mocked(playNotes)
      .mockReturnValueOnce(comparison.promise)
      .mockReturnValueOnce(comparison.promise)
      .mockReturnValueOnce(second.promise);
    await click(/^Ouvir a certa/);
    await click('Próxima');
    await act(async () => comparison.resolve({ ok: false, reason: 'load-failed' }));
    expect(screen.queryByText(AUDIO_WARNING)).toBeNull();
    expect(option(qs[1]!.options[0]!.label).disabled).toBe(true);
    expect(vi.mocked(playNotes).mock.lastCall).toEqual([midisOf(qs[1]!.audio), qs[1]!.audio!.mode]);
    await act(async () => second.resolve({ ok: true }));
    expect(option(qs[1]!.options[0]!.label).disabled).toBe(false);
  });

  it('comparar com "Ouvir de novo" ainda carregando não trava o botão', async () => {
    const [q] = expected();
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(option(wrongOf(q!).label));
    const replay = pending();
    vi.mocked(playNotes).mockReturnValueOnce(replay.promise).mockReturnValueOnce(replay.promise);
    await click('Ouvir de novo');
    await click(/^Ouvir a certa/);
    await act(async () => replay.resolve({ ok: true }));
    const right = q!.optionAudio![q!.answer]!;
    expect(vi.mocked(playNotes).mock.lastCall).toEqual([midisOf(right), right.mode]);
    expect((screen.getByRole('button', { name: 'Ouvir de novo' }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('comparação que falha avisa e mantém a resposta registrada', async () => {
    const qs = expected();
    render(<EarTrainer />);
    await click('Começar rodada');
    await press(option(wrongOf(qs[0]!).label));
    vi.mocked(playNotes).mockResolvedValueOnce({ ok: false, reason: 'load-failed' });
    await click(/^Ouvir a sua resposta/);
    expect(screen.getByText(AUDIO_WARNING)).toBeTruthy();
    expect(screen.getByText(`Era ${labelOf(qs[0]!, qs[0]!.answer)}`)).toBeTruthy();
    await click('Próxima');
    expect(screen.queryByText(AUDIO_WARNING)).toBeNull();
    await answer(qs.slice(1), () => true);
    expect(screen.getByText('Você acertou 9 de 10')).toBeTruthy();
  });

  it('teclas 1–9 escolhem e só as 9 primeiras opções têm número', async () => {
    const all = [...earItemIds('intervalos')];
    const [q] = expected({ items: all });
    visit(`?itens=${all.join(',')}`);
    render(<EarTrainer />);
    await click('Começar rodada');
    expect(q!.options).toHaveLength(12);
    const buttons = q!.options.map((o) => option(o.label));
    expect(buttons.map((b) => b.querySelector('[aria-hidden]')!.textContent)).toEqual([
      '1', '2', '3', '4', '5', '6', '7', '8', '9', '', '', '',
    ]);
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: '9' }));
    expect(buttons[8]!.dataset.state).toBe(q!.options[8]!.value === q!.answer ? 'answer' : 'wrong');
  });

  it('o fim agrupa os erros e liga para os intervalos', async () => {
    const qs = expected();
    render(<EarTrainer />);
    await click('Começar rodada');
    await answer(qs, (i) => i > 3);
    expect(screen.getByText('Você acertou 6 de 10')).toBeTruthy();
    expect(screen.getByText('Para treinar mais:')).toBeTruthy();
    const counts = new Map<string, number>();
    for (const q of qs.slice(0, 4)) counts.set(q.answer, (counts.get(q.answer) ?? 0) + 1);
    const links = screen.getAllByRole('link');
    expect(links).toHaveLength(counts.size);
    for (const [id, n] of counts) {
      const link = screen.getByRole('link', { name: earOptionLabel('intervalos', id) });
      expect(link.getAttribute('href')).toMatch(new RegExp(`/intervalos/${id}/$`));
      expect(link.closest('li')!.textContent).toContain(n === 1 ? 'errou 1 vez' : `errou ${n} vezes`);
    }
    await click('Nova rodada');
    expect(screen.queryByText('Para treinar mais:')).toBeNull();
  });

  it('acordes errados ligam para /acordes/la/<tipo>/', async () => {
    visit('?modo=acordes');
    const qs = expected({ mode: 'acordes', items: ['maior', 'menor'] });
    render(<EarTrainer />);
    await click('Começar rodada');
    await answer(qs, (i) => i !== 0);
    const link = screen.getByRole('link', { name: earOptionLabel('acordes', qs[0]!.answer) });
    expect(link.getAttribute('href')).toMatch(new RegExp(`/acordes/la/${qs[0]!.answer}/$`));
  });

  it('rodada perfeita não mostra "Para treinar mais:", e nada é gravado', async () => {
    const stored = JSON.stringify({ ...localStorage });
    const setItem = watchStorage();
    render(<EarTrainer />);
    await click('Começar rodada');
    await answer(expected(), () => true);
    expect(screen.getByText('Você acertou 10 de 10')).toBeTruthy();
    expect(screen.queryByText('Para treinar mais:')).toBeNull();
    expect(setItem).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    expect(JSON.stringify({ ...localStorage })).toBe(stored);
    expect($progress.get()).toEqual({ criteria: {}, quizzes: {} });
  });
});
