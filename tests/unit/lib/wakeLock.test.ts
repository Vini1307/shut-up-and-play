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

  function makeSentinel() {
    const listeners: Array<() => void> = [];
    return {
      release: vi.fn().mockResolvedValue(undefined),
      addEventListener: (_: string, cb: () => void) => listeners.push(cb),
      fire: () => listeners.forEach((cb) => cb()),
    };
  }

  it('não re-adquire se ainda segura um sentinel (sem vazar)', async () => {
    const request = vi.fn().mockImplementation(async () => makeSentinel());
    setWakeLock({ request });
    const lock = keepScreenOn();
    await flush();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(request).toHaveBeenCalledTimes(1);
    lock.release();
  });

  it('re-adquire após o sentinel ser liberado pelo navegador, até ser liberado', async () => {
    const sentinels: ReturnType<typeof makeSentinel>[] = [];
    const request = vi.fn().mockImplementation(async () => {
      const s = makeSentinel();
      sentinels.push(s);
      return s;
    });
    setWakeLock({ request });
    const lock = keepScreenOn();
    await flush();
    sentinels[0]!.fire();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
    lock.release();
    sentinels[1]!.fire();
    document.dispatchEvent(new Event('visibilitychange'));
    await flush();
    expect(request).toHaveBeenCalledTimes(2);
  });
});
