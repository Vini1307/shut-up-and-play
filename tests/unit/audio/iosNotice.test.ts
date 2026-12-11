// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

beforeEach(() => {
  localStorage.clear();
  vi.resetModules();
});
afterEach(() => vi.unstubAllGlobals());

async function load() {
  return import('../../../src/audio/iosNotice');
}

describe('iosNotice', () => {
  it('mostra no iPhone até dispensar', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', platform: 'iPhone', maxTouchPoints: 5 });
    const { shouldShowIosNotice, dismissIosNotice } = await load();
    expect(shouldShowIosNotice()).toBe(true);
    dismissIosNotice();
    expect(shouldShowIosNotice()).toBe(false);
  });
  it('detecta iPadOS (MacIntel com toque)', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 });
    expect((await load()).shouldShowIosNotice()).toBe(true);
  });
  it('não mostra em desktop', async () => {
    vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 });
    expect((await load()).shouldShowIosNotice()).toBe(false);
  });
});
