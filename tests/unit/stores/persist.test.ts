// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => vi.restoreAllMocks());

describe('persist', () => {
  // parse que lança recusa o valor inteiro
  const schema = (raw: unknown): { a: number } => {
    const a = (raw as { a?: unknown } | null)?.a;
    if (typeof a !== 'number') throw new Error('inválido');
    return { a };
  };

  it('readJSON devolve o valor válido', async () => {
    const { readJSON } = await import('../../../src/stores/persist');
    localStorage.setItem('sup:x', '{"a":2}');
    expect(readJSON('sup:x', schema, { a: 0 })).toEqual({ a: 2 });
  });

  it('readJSON cai no fallback com JSON corrompido ou inválido', async () => {
    const { readJSON } = await import('../../../src/stores/persist');
    localStorage.setItem('sup:x', '{oops');
    expect(readJSON('sup:x', schema, { a: 0 })).toEqual({ a: 0 });
    localStorage.setItem('sup:x', '{"a":"b"}');
    expect(readJSON('sup:x', schema, { a: 0 })).toEqual({ a: 0 });
  });

  it('readJSON/writeJSON não propagam exceções do localStorage', async () => {
    const { readJSON, writeJSON } = await import('../../../src/stores/persist');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceeded');
    });
    expect(readJSON('sup:x', schema, { a: 1 })).toEqual({ a: 1 });
    expect(() => writeJSON('sup:x', { a: 3 })).not.toThrow();
  });

  it('isRecord e oneOf', async () => {
    const { isRecord, oneOf } = await import('../../../src/stores/persist');
    expect(isRecord({})).toBe(true);
    expect(isRecord([])).toBe(false);
    expect(isRecord(null)).toBe(false);
    expect(isRecord('x')).toBe(false);
    expect(oneOf('b', ['a', 'b'] as const, 'a')).toBe('b');
    expect(oneOf('z', ['a', 'b'] as const, 'a')).toBe('a');
    expect(oneOf(1.125, [1, 1.125] as const, 1)).toBe(1.125);
    expect(oneOf('1', [1, 1.125] as const, 1)).toBe(1);
  });

  it('readString valida contra a lista permitida; writeString grava cru', async () => {
    const { readString, writeString } = await import('../../../src/stores/persist');
    expect(readString('sup:t', ['a', 'b'] as const, 'a')).toBe('a');
    writeString('sup:t', 'b');
    expect(localStorage.getItem('sup:t')).toBe('b');
    expect(readString('sup:t', ['a', 'b'] as const, 'a')).toBe('b');
    localStorage.setItem('sup:t', 'zzz');
    expect(readString('sup:t', ['a', 'b'] as const, 'a')).toBe('a');
  });

  it('onKeyChange avisa da chave e de tudo apagado em outra aba, até ser desligado', async () => {
    const { onKeyChange } = await import('../../../src/stores/persist');
    const cb = vi.fn();
    const off = onKeyChange('sup:x', cb);
    const fire = (key: string | null) => window.dispatchEvent(new StorageEvent('storage', { key }));
    fire('sup:y');
    expect(cb).not.toHaveBeenCalled();
    fire('sup:x');
    fire(null);
    expect(cb).toHaveBeenCalledTimes(2);
    off();
    fire('sup:x');
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it('onKeyChange avisa quando a página volta do cache do botão Voltar, e só aí', async () => {
    const { onKeyChange } = await import('../../../src/stores/persist');
    const cb = vi.fn();
    const off = onKeyChange('sup:x', cb);
    const show = (persisted: boolean) => window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted }));
    show(false);
    expect(cb).not.toHaveBeenCalled();
    show(true);
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    show(true);
    expect(cb).toHaveBeenCalledTimes(1);
  });
});
