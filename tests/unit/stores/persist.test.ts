// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'astro/zod';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => vi.restoreAllMocks());

describe('persist', () => {
  const schema = z.object({ a: z.number() });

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

  it('readString valida contra a lista permitida; writeString grava cru', async () => {
    const { readString, writeString } = await import('../../../src/stores/persist');
    expect(readString('sup:t', ['a', 'b'] as const, 'a')).toBe('a');
    writeString('sup:t', 'b');
    expect(localStorage.getItem('sup:t')).toBe('b');
    expect(readString('sup:t', ['a', 'b'] as const, 'a')).toBe('b');
    localStorage.setItem('sup:t', 'zzz');
    expect(readString('sup:t', ['a', 'b'] as const, 'a')).toBe('a');
  });
});
