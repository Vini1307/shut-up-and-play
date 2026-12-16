// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildBlocks, newSession, pause, tick, type Session } from '../../../src/lib/training';
import { trainingLevels as levels } from '../fixtures/trainingLevels';

const KEY = 'sup:training:v1';
const MIN = 60_000;
const NOW = new Date(2026, 11, 16, 12);
const T0 = NOW.getTime();
const blocks = buildBlocks(30, levels, { criteria: {}, quizzes: {} }, [], NOW);
const session = (): Session => newSession(30, blocks, T0);

const load = () => import('../../../src/stores/training');
const saved = () => JSON.parse(localStorage.getItem(KEY)!);
/** Grava como outra aba: muda o armazenamento e dispara o evento que só as outras recebem. */
function fromOtherTab(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new StorageEvent('storage', { key }));
}

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => vi.restoreAllMocks());

describe('gravar e reler', () => {
  it('abrir a página não grava nada', async () => {
    const m = await load();
    expect(m.$training.get()).toEqual({ session: null, history: [], bpm: {} });
    expect(localStorage.length).toBe(0);
  });

  it('a sessão volta pausada, com o tempo do último salvamento, sem o tempo de página fechada', async () => {
    const a = await load();
    a.saveBpm('n0-acordes-colcheias', 64);
    a.saveSession(session(), T0 + 2 * MIN);
    // na aba aberta ela segue andando
    expect(a.$training.get().session).toMatchObject({ elapsedMs: 2 * MIN, runningSince: T0 + 2 * MIN });

    vi.resetModules();
    const b = await load();
    const back = b.resumeSession(levels, T0 + 50 * MIN);
    expect(back).toEqual({ ...session(), elapsedMs: 2 * MIN, trainedMs: 2 * MIN, playedMs: [2 * MIN, 0, 0, 0, 0], runningSince: null });
    expect(b.$training.get().bpm).toEqual({ 'n0-acordes-colcheias': 64 });
  });

  it('salvar várias vezes não conta o mesmo tempo de novo', async () => {
    const m = await load();
    m.saveSession(session(), T0 + MIN);
    m.saveSession(m.$training.get().session!, T0 + 2 * MIN);
    expect(m.$training.get().session).toMatchObject({ elapsedMs: 2 * MIN, trainedMs: 2 * MIN });
  });

  it('saveBpm acerta o relógio da sessão antes de gravar, e ela segue andando', async () => {
    const m = await load();
    m.saveSession(session(), T0);
    m.saveBpm('x', 70, T0 + 2 * MIN);
    expect(saved().session).toMatchObject({ elapsedMs: 2 * MIN, trainedMs: 2 * MIN });
    expect(m.$training.get().session).toMatchObject({ elapsedMs: 2 * MIN, runningSince: T0 + 2 * MIN });
    m.saveSession(pause(m.$training.get().session!, T0 + 3 * MIN), T0 + 3 * MIN);
    m.saveBpm('x', 74, T0 + 9 * MIN);
    expect(m.$training.get().session).toMatchObject({ elapsedMs: 3 * MIN, runningSince: null });
  });

  it('saveBpm fica entre 30 e 250', async () => {
    const m = await load();
    m.saveBpm('x', 999);
    expect(saved().bpm).toEqual({ x: 250 });
  });

  it('com o armazenamento bloqueado, a ação não lança e o estado muda', async () => {
    const m = await load();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(() => m.saveBpm('x', 70)).not.toThrow();
    expect(m.$training.get().bpm).toEqual({ x: 70 });
  });
});

describe('parseTraining', () => {
  it('o que não é objeto vira o padrão; JSON cortado também', async () => {
    const { parseTraining } = await load();
    const blank = { session: null, history: [], bpm: {} };
    for (const raw of [null, 3, 'x', [], {}]) expect(parseTraining(raw)).toEqual(blank);
    localStorage.setItem(KEY, '{"bpm":{"a"');
    vi.resetModules();
    expect((await load()).$training.get()).toEqual(blank);
  });

  it('cada campo estragado cai sozinho, e os outros ficam', async () => {
    const { parseTraining } = await load();
    const good = { session: pause(session(), T0 + MIN), history: [{ date: '2026-12-15', minutes: 15, blocks: ['acordes'] }], bpm: { a: 80 } };
    expect(parseTraining(good)).toEqual(good);
    expect(parseTraining({ ...good, session: 'x' })).toEqual({ ...good, session: null });
    expect(parseTraining({ ...good, history: 7 })).toEqual({ ...good, history: [] });
    expect(parseTraining({ ...good, bpm: [] })).toEqual({ ...good, bpm: {} });
  });

  it('no histórico e no BPM, só o item ruim sai', async () => {
    const { parseTraining } = await load();
    const ok = { date: '2026-12-15', minutes: 15, blocks: ['acordes'] };
    const history = [
      ok,
      { ...ok, date: '15/12/2026' },
      { ...ok, date: '2026-13-45' },
      { ...ok, minutes: -1 },
      { ...ok, blocks: ['danca'] },
      null,
    ];
    expect(parseTraining({ history, bpm: { a: 80, b: '80', c: 10, d: null } })).toEqual({
      session: null,
      history: [ok],
      bpm: { a: 80 },
    });
  });

  it('sessão salva antes de existir playedMs volta, com o tempo do bloco atual', async () => {
    const { parseTraining } = await load();
    const { playedMs: _p, ...old } = pause(session(), T0 + MIN);
    expect(parseTraining({ session: old }).session).toEqual(pause(session(), T0 + MIN));
  });

  it.each([
    ['minutes', 20],
    ['blocks', []],
    ['blocks', [{ kind: 'danca', seconds: 60, level: 0 }]],
    ['blocks', [{ kind: 'acordes', seconds: 0, level: 0 }]],
    ['blocks', [{ kind: 'acordes', seconds: 60, level: 0, drillId: 3 }]],
    ['index', 99],
    ['index', 0.5],
    ['elapsedMs', -1],
    ['trainedMs', 'x'],
    ['playedMs', [0]],
    ['playedMs', [0, 0, 0, 0, -1]],
    ['playedMs', 'x'],
    ['done', ['danca']],
    ['startedAt', 'ontem'],
  ])('sessão com %s inválido é descartada', async (field, value) => {
    const { parseTraining } = await load();
    expect(parseTraining({ session: session() }).session).not.toBeNull();
    expect(parseTraining({ session: { ...session(), [field]: value } }).session).toBeNull();
  });
});

describe('resumeSession', () => {
  /** Aquecimento feito inteiro: 5 minutos treinados. */
  const trained = () => pause(tick(session(), T0 + 5 * MIN).session, T0 + 5 * MIN);

  it('sem sessão, null', async () => {
    expect((await load()).resumeSession(levels, T0)).toBeNull();
  });

  it('sessão de ontem sai, e o que foi treinado entra no dia dela', async () => {
    const m = await load();
    m.saveSession(trained(), T0 + 5 * MIN);
    expect(m.resumeSession(levels, T0 + 24 * 60 * MIN)).toBeNull();
    expect(saved()).toEqual({
      session: null,
      history: [{ date: '2026-12-16', minutes: 5, blocks: ['aquecimento'] }],
      bpm: {},
    });
  });

  it.each([
    ['exercício', { drillId: 'sumiu' }],
    ['música', { songId: 'sumiu' }],
    ['quiz', { quizId: 'sumiu' }],
  ])('%s que não existe mais descarta a sessão e guarda o treinado', async (_what, change) => {
    const m = await load();
    const s = trained();
    m.saveSession({ ...s, blocks: [...s.blocks.slice(0, -1), { ...s.blocks.at(-1)!, ...change }] }, T0 + 5 * MIN);
    expect(m.resumeSession(levels, T0 + 6 * MIN)).toBeNull();
    expect(m.$training.get().history).toEqual([{ date: '2026-12-16', minutes: 5, blocks: ['aquecimento'] }]);
  });
});

describe('finishSession e discardSession', () => {
  it('fecha a conta do bloco atual, soma minutos e junta blocos no mesmo dia', async () => {
    const m = await load();
    m.saveSession(session(), T0);
    m.finishSession(T0 + 4 * MIN);
    m.saveSession(newSession(15, [blocks[1]!], T0 + 10 * MIN), T0 + 10 * MIN);
    m.finishSession(T0 + 15 * MIN);
    expect(saved()).toEqual({
      session: null,
      history: [{ date: '2026-12-16', minutes: 9, blocks: ['aquecimento', 'acordes'] }],
      bpm: {},
    });
  });

  it('sem nenhum bloco feito, o dia não entra no histórico', async () => {
    const m = await load();
    m.saveSession(session(), T0);
    m.finishSession(T0 + MIN);
    expect(m.$training.get()).toMatchObject({ session: null, history: [] });
  });

  it('discardSession apaga sem gravar o dia', async () => {
    const m = await load();
    m.saveSession(session(), T0 + 5 * MIN);
    m.discardSession();
    expect(saved()).toMatchObject({ session: null, history: [] });
  });

  it('guarda os últimos 400 dias', async () => {
    const history = ['2025-11-11', '2025-11-12'].map((date) => ({ date, minutes: 5, blocks: ['acordes'] }));
    localStorage.setItem(KEY, JSON.stringify({ history }));
    const m = await load();
    m.saveSession(session(), T0);
    m.finishSession(T0 + 5 * MIN);
    // de 12/11/2025 a 16/12/2026 são 400 dias, contando os dois
    expect(m.$training.get().history.map((h) => h.date)).toEqual(['2025-11-12', '2026-12-16']);
  });
});

describe('duas abas', () => {
  it('a gravação da outra aba chega, e esta não grava de volta', async () => {
    const t = await load();
    const p = await import('../../../src/stores/progress');
    localStorage.setItem(KEY, JSON.stringify({ bpm: { a: 70 } }));
    localStorage.setItem('sup:progress:v1', JSON.stringify({ quizzes: { q: [0.9] } }));
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'sup:progress:v1' }));
    expect(t.$training.get().bpm).toEqual({ a: 70 });
    expect(p.$progress.get().quizzes).toEqual({ q: [0.9] });
    expect(setItem).not.toHaveBeenCalled();
  });

  it('marcar um critério aqui mantém o quiz feito na outra aba', async () => {
    const p = await import('../../../src/stores/progress');
    fromOtherTab('sup:progress:v1', { criteria: {}, quizzes: { 'n0-ouvido': [1] } });
    p.markCriterionToday('n0-riffs-solo');
    const now = JSON.parse(localStorage.getItem('sup:progress:v1')!);
    expect(now.quizzes).toEqual({ 'n0-ouvido': [1] });
    expect(now.criteria['n0-riffs-solo']).toHaveLength(1);
  });

  it('voltar com o botão Voltar relê tudo sem gravar, e a próxima ação mantém o que a outra página salvou', async () => {
    const t = await load();
    const p = await import('../../../src/stores/progress');
    localStorage.setItem(KEY, JSON.stringify({ bpm: { a: 70 } }));
    localStorage.setItem('sup:progress:v1', JSON.stringify({ quizzes: { q: [0.9] } }));
    const setItem = vi.spyOn(Storage.prototype, 'setItem');
    window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
    expect(setItem).not.toHaveBeenCalled();
    t.saveBpm('b', 90);
    p.markCriterionToday('c');
    expect(saved().bpm).toEqual({ a: 70, b: 90 });
    expect(JSON.parse(localStorage.getItem('sup:progress:v1')!).quizzes).toEqual({ q: [0.9] });
  });
});
