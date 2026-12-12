interface Sentinel {
  release(): Promise<void>;
  addEventListener?(type: 'release', cb: () => void): void;
}

/** Mantém a tela acesa. Nunca rejeita; sem suporte vira no-op. */
export function keepScreenOn(): { release(): void } {
  let released = false;
  let sentinel: Sentinel | null = null;
  let pending = false;

  const acquire = async () => {
    const wl = typeof navigator !== 'undefined' ? (navigator as Navigator & { wakeLock?: { request(t: 'screen'): Promise<Sentinel> } }).wakeLock : undefined;
    if (!wl || released || pending || sentinel) return;
    pending = true;
    try {
      const s = await wl.request('screen');
      if (released) void s.release().catch(() => {});
      else {
        sentinel = s;
        s.addEventListener?.('release', () => {
          if (sentinel === s) sentinel = null;
        });
      }
    } catch {
      // sem permissão ou bateria baixa: segue sem manter a tela acesa
    } finally {
      pending = false;
    }
  };

  const onVisible = () => {
    if (document.visibilityState === 'visible') {
      // o navegador solta o lock ao esconder a aba (evento 'release'); só re-adquire se não há um ativo
      void acquire();
    }
  };

  document.addEventListener('visibilitychange', onVisible);
  void acquire();

  return {
    release() {
      if (released) return;
      released = true;
      document.removeEventListener('visibilitychange', onVisible);
      const s = sentinel;
      sentinel = null;
      if (s) void s.release().catch(() => {});
    },
  };
}
