import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { playNotes } from '../../../src/audio/engine';
import { Quiz } from '../../../src/components/trail/Quiz';
import { buildQuiz } from '../../../src/quiz/generators';
import { makeRng } from '../../../src/quiz/rng';
import type { QuizQuestion } from '../../../src/quiz/types';
import { $progress } from '../../../src/stores/progress';
import { midisOf } from '../quiz/audio';

// Nada toca no teste: o motor vira um espião.
vi.mock('../../../src/audio/engine', () => ({
  playNotes: vi.fn(async () => ({ ok: true })),
  preloadAudio: vi.fn(async () => {}),
  preloadSamples: vi.fn(async () => {}),
}));

const SEED = 1_700_000_000_000;

beforeEach(() => {
  localStorage.clear();
  $progress.set({ criteria: {}, quizzes: {} });
  vi.mocked(playNotes).mockReset();
  vi.mocked(playNotes).mockResolvedValue({ ok: true });
  vi.spyOn(Date, 'now').mockReturnValue(SEED);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const props = (id: string) => ({ criterionId: id, minScore: 0.9, rounds: 2, questions: 10 });
const expected = (id: string) => buildQuiz(id, 10, makeRng(SEED));
const labelOf = (q: QuizQuestion, value: string) => q.options.find((o) => o.value === value)!.label;
const wrongLabel = (q: QuizQuestion) => q.options.find((o) => o.value !== q.answer)!.label;

async function click(name: string | RegExp) {
  await act(async () => fireEvent.click(screen.getByRole('button', { name })));
}

/** Responde cada pergunta (certo ou errado) e avança ("Ver resultado" na última). */
async function answer(qs: QuizQuestion[], correct: (i: number) => boolean) {
  for (const [i, q] of qs.entries()) {
    await click(correct(i) ? labelOf(q, q.answer) : wrongLabel(q));
    await click(/^(Próxima|Ver resultado)$/);
  }
}

describe('Quiz', () => {
  it('10 respostas gravam uma nota só, ao terminar', async () => {
    const qs = expected('n0-teoria');
    render(<Quiz {...props('n0-teoria')} />);
    await click('Começar rodada');
    expect(screen.getByText(qs[0]!.prompt)).toBeTruthy();
    await click(labelOf(qs[0]!, qs[0]!.answer));
    expect(screen.getByText('Certo!')).toBeTruthy();
    expect(screen.getByText(qs[0]!.explanation)).toBeTruthy();
    await click('Próxima');
    expect($progress.get().quizzes['n0-teoria']).toBeUndefined();
    await answer(qs.slice(1), (i) => i !== 0);
    expect(screen.getByText('Você acertou 9 de 10')).toBeTruthy();
    expect($progress.get().quizzes['n0-teoria']).toEqual([0.9]);
    expect(screen.getByText('Rodadas seguidas com ≥ 90%: 1 de 2')).toBeTruthy();
  });

  it('a última pergunta avança com "Ver resultado" e a nota sai na região viva montada desde o início', async () => {
    const qs = expected('n0-teoria');
    render(<Quiz {...props('n0-teoria')} />);
    const live = screen.getByRole('status');
    expect(live.textContent).toBe('');
    await click('Começar rodada');
    await answer(qs.slice(0, 9), () => true);
    await click(labelOf(qs[9]!, qs[9]!.answer));
    expect(screen.queryByRole('button', { name: 'Próxima' })).toBeNull();
    await click('Ver resultado');
    // o mesmo nó de antes da rodada: só o texto mudou, e o leitor de tela anuncia
    expect(screen.getByRole('status')).toBe(live);
    expect(live.textContent).toBe('Você acertou 10 de 10');
  });

  it('resposta errada mostra a certa', async () => {
    const [q] = expected('n1-teoria');
    render(<Quiz {...props('n1-teoria')} />);
    await click('Começar rodada');
    await click(wrongLabel(q!));
    expect(screen.getByText(`Era ${labelOf(q!, q!.answer)}`)).toBeTruthy();
    expect(screen.getByText(q!.explanation)).toBeTruthy();
    for (const o of q!.options) {
      expect((screen.getByRole('button', { name: o.label }) as HTMLButtonElement).disabled).toBe(true);
    }
  });

  it('Recomeçar no meio não grava nada', async () => {
    const qs = expected('n0-teoria');
    render(<Quiz {...props('n0-teoria')} />);
    await click('Começar rodada');
    await answer(qs.slice(0, 3), () => true);
    await click('Recomeçar');
    expect($progress.get().quizzes).toEqual({});
    expect(screen.getByText(qs[0]!.prompt)).toBeTruthy();
    expect(screen.queryByText(/Você acertou/)).toBeNull();
  });

  it('pergunta com som toca ao aparecer e libera as opções depois', async () => {
    const [q] = expected('n0-ouvido');
    let resolve!: (r: { ok: true }) => void;
    vi.mocked(playNotes).mockImplementationOnce(() => new Promise((r) => (resolve = r)));
    render(<Quiz {...props('n0-ouvido')} />);
    await click('Começar rodada');
    expect(playNotes).toHaveBeenCalledWith(midisOf(q!.audio), q!.audio!.mode);
    const option = () => screen.getByRole('button', { name: q!.options[0]!.label }) as HTMLButtonElement;
    expect(option().disabled).toBe(true);
    await act(async () => resolve({ ok: true }));
    expect(option().disabled).toBe(false);
    await click('Ouvir de novo');
    expect(playNotes).toHaveBeenCalledTimes(2);
  });

  it('Recomeçar com o som ainda carregando pede as notas da pergunta nova antes de liberar', async () => {
    const [oldQ] = expected('n0-ouvido');
    // o motor agrupa: enquanto o 1º pedido carrega, o 2º recebe a MESMA promessa
    let releaseOld!: (r: { ok: true }) => void;
    const pendingOld = new Promise<{ ok: true }>((r) => (releaseOld = r));
    let releaseNew!: (r: { ok: true }) => void;
    vi.mocked(playNotes)
      .mockReturnValueOnce(pendingOld)
      .mockReturnValueOnce(pendingOld)
      .mockImplementationOnce(() => new Promise((r) => (releaseNew = r)));
    render(<Quiz {...props('n0-ouvido')} />);
    await click('Começar rodada');
    vi.mocked(Date.now).mockReturnValue(SEED + 1);
    const [newQ] = buildQuiz('n0-ouvido', 10, makeRng(SEED + 1));
    expect(midisOf(newQ!.audio)).not.toEqual(midisOf(oldQ!.audio));
    await click('Recomeçar');
    const option = () => screen.getByRole('button', { name: newQ!.options[0]!.label }) as HTMLButtonElement;
    await act(async () => releaseOld({ ok: true }));
    // o que soou foi a pergunta velha: pede de novo, e as opções seguem travadas
    expect(playNotes).toHaveBeenCalledTimes(3);
    expect(vi.mocked(playNotes).mock.calls[2]).toEqual([midisOf(newQ!.audio), newQ!.audio!.mode]);
    expect(option().disabled).toBe(true);
    await act(async () => releaseNew({ ok: true }));
    expect(option().disabled).toBe(false);
  });

  it('som que falha mostra o aviso e as opções ficam desabilitadas', async () => {
    const [q] = expected('n0-ouvido');
    vi.mocked(playNotes).mockResolvedValue({ ok: false, reason: 'load-failed' });
    render(<Quiz {...props('n0-ouvido')} />);
    await click('Começar rodada');
    expect(screen.getByText('Não deu para tocar o som. Tente de novo.')).toBeTruthy();
    for (const o of q!.options) {
      expect((screen.getByRole('button', { name: o.label }) as HTMLButtonElement).disabled).toBe(true);
    }
    // tentar de novo com o som funcionando libera
    vi.mocked(playNotes).mockResolvedValue({ ok: true });
    await click('Ouvir de novo');
    expect(screen.queryByText('Não deu para tocar o som. Tente de novo.')).toBeNull();
    expect((screen.getByRole('button', { name: q!.options[0]!.label }) as HTMLButtonElement).disabled).toBe(false);
  });

  it('tempo esgotado conta como erro', async () => {
    vi.restoreAllMocks();
    vi.useFakeTimers({ now: SEED });
    const qs = expected('n2-teoria');
    const timed = qs.findIndex((q) => q.timeLimitMs);
    expect(timed).toBeGreaterThanOrEqual(0);
    render(<Quiz {...props('n2-teoria')} />);
    await click('Começar rodada');
    await answer(qs.slice(0, timed), () => true);
    const q = qs[timed]!;
    expect(screen.getByRole('timer').textContent).toContain('5 s');
    await act(async () => vi.advanceTimersByTime(2100));
    expect(screen.getByRole('timer').textContent).toContain('3 s');
    expect(screen.queryByText(/^Era /)).toBeNull();
    await act(async () => vi.advanceTimersByTime(q.timeLimitMs! - 2100));
    expect(screen.getByText(`Era ${labelOf(q, q.answer)}`)).toBeTruthy();
    expect(screen.getByText(/Tempo esgotado/)).toBeTruthy();
    await click('Próxima');
    await answer(qs.slice(timed + 1), () => true);
    expect(screen.getByText('Você acertou 9 de 10')).toBeTruthy();
    expect($progress.get().quizzes['n2-teoria']).toEqual([0.9]);
  });

  it('duas rodadas com 10/10 mostram Cumprido ✓', async () => {
    const qs = expected('n0-teoria');
    render(<Quiz {...props('n0-teoria')} />);
    await click('Começar rodada');
    await answer(qs, () => true);
    expect(screen.getByText('Você acertou 10 de 10')).toBeTruthy();
    expect(screen.queryByText('Cumprido ✓')).toBeNull();
    await click('Nova rodada');
    await answer(qs, () => true);
    expect($progress.get().quizzes['n0-teoria']).toEqual([1, 1]);
    expect(screen.getByText('Cumprido ✓')).toBeTruthy();
  });

  it('minScore 0,8 aparece como 80%', () => {
    render(<Quiz criterionId="n2-teoria" minScore={0.8} rounds={2} questions={10} />);
    expect(screen.getByText('Rodadas seguidas com ≥ 80%: 0 de 2')).toBeTruthy();
  });

  it('teclas 1–4 escolhem e Enter avança', async () => {
    const qs = expected('n1-teoria');
    render(<Quiz {...props('n1-teoria')} />);
    await click('Começar rodada');
    expect(document.activeElement).toBe(screen.getByText(qs[0]!.prompt));
    const idx = qs[0]!.options.findIndex((o) => o.value === qs[0]!.answer);
    await act(async () => fireEvent.keyDown(document.activeElement!, { key: String(idx + 1) }));
    expect(screen.getByText('Certo!')).toBeTruthy();
    // respondida, o foco vai para "Próxima": no navegador o Enter já clica nela
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Próxima' }));
    // fora de um botão, o Enter também avança
    await act(async () => fireEvent.keyDown(screen.getByText(qs[0]!.prompt), { key: 'Enter' }));
    expect(screen.getByText(qs[1]!.prompt)).toBeTruthy();
  });
});
