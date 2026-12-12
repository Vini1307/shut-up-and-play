// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepScreenOn } from '../../../src/lib/wakeLock';

const flush = () => new Promise((r) => setTimeout(r, 0));

function setWakeLock(value: unknown) {
  Object.defineProperty(navigator, 'wakeLock', { value, configurable: true });
}

afterEach(() => {
  delete (navigator as unknown as Record<string, unknown>).wakeLock;
  vi.restoreAllMocks();
});

describe('keepScreenOn', () => {
  it('sem navigator.wakeLock não lança', () => {
    setWakeLock(undefined);
    expect(() => keepScreenOn().release()).not.toThrow();
  });

  it('com request rejeitando não lança', async () => {
    setWakeLock({ request: vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError')) });
    const lock = keepScreenOn();
    await flush();
    expect(() => lock.release()).not.toThrow();
  });

  it('adquire e libera o sentinel', async () => {
    const sentinel = { release: vi.fn().mockResolvedValue(undefined) };
    const request = vi.fn().mockResolvedValue(sentinel);
    setWakeLock({ request });
    const lock = keepScreenOn();
    await flush();
    expect(request).toHaveBeenCalledWith('screen');
    lock.release();
    expect(sentinel.release).toHaveBeenCalled();
  });

  it('libera o sentinel que chega depois do release', async () => {
    const sentinel = { release: vi.fn().mockResolvedValue(undefined) };
    setWakeLock({ request: vi.fn().mockResolvedValue(sentinel) });
    const lock = keepScreenOn();
    lock.release();
    await flush();
    expect(sentinel.release).toHaveBeenCalled();
  });

  it('re-adquire ao voltar a ficar visível, até ser liberado', async () => {
    const request = vi.fn().mockResolvedValue({ release: vi.fn().mockResolvedValue(undefined) });
    setWakeLock({ request });
    const lock = keepScreenOn();
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    lock.release();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });
});
