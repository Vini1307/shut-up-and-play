import { vi } from 'vitest';

/**
 * Troca o `localStorage` por um que repassa tudo ao verdadeiro, com `setItem` espionado. O
 * happy-dom não passa por `Storage.prototype`: espionar lá não pega nada.
 * `fail` recebe o número da gravação (a partir de 1) e diz se ela falha, como num disco cheio.
 * Desfaça com `vi.unstubAllGlobals()`.
 */
export function watchStorage(fail: (nth: number) => boolean = () => false) {
  const real = localStorage;
  const setItem = vi.fn((key: string, value: string) => {
    if (fail(setItem.mock.calls.length)) throw new DOMException('cheio', 'QuotaExceededError');
    real.setItem(key, value);
  });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => real.getItem(key),
    removeItem: (key: string) => real.removeItem(key),
    setItem,
  });
  return setItem;
}

/** Armazenamento bloqueado: ler e gravar lançam. Devolve os espiões, para conferir que foram chamados. */
export function blockStorage() {
  const refuse = () => {
    throw new DOMException('bloqueado', 'SecurityError');
  };
  const blocked = { getItem: vi.fn(refuse), setItem: vi.fn(refuse), removeItem: vi.fn(refuse) };
  vi.stubGlobal('localStorage', blocked);
  return blocked;
}
