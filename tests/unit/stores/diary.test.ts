// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blockStorage, watchStorage } from '../fixtures/storage';

const KEY = 'sup:diary:v1';
const load = () => import('../../../src/stores/diary');
const saved = () => JSON.parse(localStorage.getItem(KEY)!);
const point = (date: string, bpm: number, drillId = 'a') => ({ date, drillId, bpm });
function fromOtherTab(value: unknown) {
  localStorage.setItem(KEY, JSON.stringify(value));
  window.dispatchEvent(new StorageEvent('storage', { key: KEY }));
}

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('$diary', () => {
  it('abrir a página não grava nada e a chave é a esperada', async () => {
    const m = await load();
    expect(m.DIARY_KEY).toBe(KEY);
    expect(m.$diary.get()).toEqual({ bpm: [], notes: {} });
    expect(localStorage.length).toBe(0);
  });

  it('lê o salvo, campo a campo; JSON quebrado vira vazio', async () => {
    localStorage.setItem(KEY, JSON.stringify({ bpm: [point('2026-12-10', 60), { x: 1 }], notes: { a: 'b' } }));
    expect((await load()).$diary.get()).toEqual({ bpm: [point('2026-12-10', 60)], notes: {} });
    localStorage.setItem(KEY, '{quebrado');
    vi.resetModules();
    expect((await load()).$diary.get()).toEqual({ bpm: [], notes: {} });
  });

  it('saveBpmPoint e saveNote gravam e voltam ao reabrir', async () => {
    const a = await load();
    a.saveBpmPoint(point('2026-12-16', 70));
    a.saveNote('2026-12-16', 'bom dia');
    expect(saved()).toEqual({ bpm: [point('2026-12-16', 70)], notes: { '2026-12-16': 'bom dia' } });
    vi.resetModules();
    expect((await load()).$diary.get()).toEqual(saved());
  });

  it('saveBpmPoint não regrava um ponto igual ao do dia', async () => {
    const m = await load();
    m.saveBpmPoint(point('2026-12-16', 70));
    const set = watchStorage();
    m.saveBpmPoint(point('2026-12-16', 70));
    expect(set).not.toHaveBeenCalled();
    m.saveBpmPoint(point('2026-12-16', 72));
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('outra aba gravou: esta relê, e a próxima gravação parte do valor mais novo', async () => {
    const m = await load();
    m.saveBpmPoint(point('2026-12-16', 70));
    fromOtherTab({ bpm: [point('2026-12-16', 70), point('2026-12-16', 90, 'b')], notes: { '2026-12-15': 'da outra aba' } });
    expect(m.$diary.get().notes).toEqual({ '2026-12-15': 'da outra aba' });
    m.saveBpmPoint(point('2026-12-16', 75));
    expect(saved()).toEqual({
      bpm: [point('2026-12-16', 75), point('2026-12-16', 90, 'b')],
      notes: { '2026-12-15': 'da outra aba' },
    });
  });

  it('outra aba gravou sem o evento ter chegado: gravar não apaga o que ela escreveu', async () => {
    const m = await load();
    m.saveBpmPoint(point('2026-12-16', 70));
    localStorage.setItem(KEY, JSON.stringify({ bpm: [point('2026-12-16', 70)], notes: { '2026-12-14': 'outra' } }));
    m.saveBpmPoint(point('2026-12-16', 80, 'b'));
    expect(saved().notes).toEqual({ '2026-12-14': 'outra' });
    m.saveNote('2026-12-16', 'minha');
    expect(saved().notes).toEqual({ '2026-12-14': 'outra', '2026-12-16': 'minha' });
    expect(saved().bpm).toHaveLength(2);
  });

  it('armazenamento cheio: não lança e o diário segue na memória', async () => {
    const m = await load();
    watchStorage(() => true);
    expect(() => m.saveBpmPoint(point('2026-12-16', 70))).not.toThrow();
    expect(() => m.saveNote('2026-12-16', 'x')).not.toThrow();
    expect(m.$diary.get().bpm).toEqual([point('2026-12-16', 70)]);
    expect(m.$diary.get().notes).toEqual({ '2026-12-16': 'x' });
  });

  it('armazenamento bloqueado: não lança e acumula na memória', async () => {
    const m = await load();
    blockStorage();
    expect(() => m.saveBpmPoint(point('2026-12-16', 70))).not.toThrow();
    m.saveBpmPoint(point('2026-12-17', 71));
    expect(m.$diary.get().bpm).toHaveLength(2);
  });

  it('apagar a nota de um dia', async () => {
    const m = await load();
    m.saveNote('2026-12-16', 'x');
    m.saveNote('2026-12-16', '');
    expect(saved().notes).toEqual({});
  });

  it('saveNote diz se a nota ficou gravada', async () => {
    const m = await load();
    expect(m.saveNote('2026-12-16', '  guardada ')).toBe(true);
    expect(m.saveNote('2026-12-16', '')).toBe(true);
    watchStorage(() => true);
    expect(m.saveNote('2026-12-16', 'não coube')).toBe(false);
    blockStorage();
    expect(m.saveNote('2026-12-17', 'bloqueada')).toBe(false);
  });
});
