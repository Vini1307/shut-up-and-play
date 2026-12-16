function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Valida um valor desconhecido. Pode lançar para recusar o valor inteiro. */
export type Parse<T> = (raw: unknown) => T;

/**
 * Lê e valida JSON. Qualquer falha (bloqueado, corrompido, `parse` que lança) devolve o
 * fallback. Sem Zod de propósito: este arquivo vai para o bundle do cliente.
 */
export function readJSON<T>(key: string, parse: Parse<T>, fallback: T): T {
  try {
    const raw = storage()?.getItem(key);
    if (raw == null) return fallback;
    return parse(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

/** Objeto simples (não array, não null). */
export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** `v` se estiver na lista permitida; senão o fallback. */
export function oneOf<T extends string | number | boolean>(
  v: unknown,
  allowed: readonly T[],
  fallback: T,
): T {
  return (allowed as readonly unknown[]).includes(v) ? (v as T) : fallback;
}

export function writeJSON(key: string, value: unknown): void {
  try {
    storage()?.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento bloqueado ou cheio: ignora */
  }
}

/**
 * Avisa quando outra aba muda a chave (ou apaga tudo). O evento `storage` não sai na aba que gravou.
 * Devolve a função que desliga.
 */
export function onKeyChange(key: string, cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (e: StorageEvent) => {
    if (e.key === key || e.key === null) cb();
  };
  window.addEventListener('storage', listener);
  return () => window.removeEventListener('storage', listener);
}

/** Lê uma string crua e valida contra uma lista permitida. */
export function readString<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  try {
    const raw = storage()?.getItem(key);
    return raw != null && (allowed as readonly string[]).includes(raw) ? (raw as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeString(key: string, value: string): void {
  try {
    storage()?.setItem(key, value);
  } catch {
    /* ignora */
  }
}

/** Primeira visita = nenhuma chave `sup:*`. Inacessível conta como primeira visita. */
export function hasAnySupKey(): boolean {
  try {
    const s = storage();
    if (!s) return false;
    for (let i = 0; i < s.length; i++) {
      if (s.key(i)?.startsWith('sup:')) return true;
    }
    return false;
  } catch {
    return false;
  }
}
