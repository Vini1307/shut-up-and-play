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
 * Avisa quando a chave pode ter mudado fora desta página: outra aba gravou (ou apagou tudo), ou a
 * página voltou do cache do botão Voltar, onde o evento `storage` não chega.
 * Devolve a função que desliga.
 */
export function onKeyChange(key: string, cb: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const listener = (e: StorageEvent) => {
    if (e.key === key || e.key === null) cb();
  };
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted) cb();
  };
  window.addEventListener('storage', listener);
  window.addEventListener('pageshow', onShow);
  return () => {
    window.removeEventListener('storage', listener);
    window.removeEventListener('pageshow', onShow);
  };
}

/**
 * Liga um store à sua chave: toda mudança é gravada, e o que muda fora desta página é relido.
 * O valor relido já está no armazenamento, então não se grava de volta.
 */
export function syncStore<T>(
  store: { set: (v: T) => void; listen: (cb: (v: T) => void) => unknown },
  key: string,
  read: () => T,
  write: (key: string, v: T) => void,
): void {
  let reread: T | undefined;
  // listen (não subscribe): não dispara na criação, então os padrões não são gravados
  store.listen((v) => {
    if (v !== reread) write(key, v);
  });
  onKeyChange(key, () => {
    reread = read();
    store.set(reread);
    reread = undefined;
  });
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

/**
 * Grava várias chaves: todas ou nenhuma. Se uma falhar (bloqueado ou cheio), desfaz as anteriores,
 * da última para a primeira, e devolve `false`.
 */
export function writeAll(entries: readonly (readonly [key: string, value: string])[]): boolean {
  const undo: (() => void)[] = [];
  try {
    const s = storage();
    if (!s) return false;
    for (const [key, value] of entries) {
      const before = s.getItem(key);
      s.setItem(key, value);
      undo.push(() => (before === null ? s.removeItem(key) : s.setItem(key, before)));
    }
    return true;
  } catch {
    try {
      for (const step of undo.reverse()) step();
    } catch {
      /* o valor antigo cabia antes; se nem ele volta, não há o que fazer */
    }
    return false;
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
