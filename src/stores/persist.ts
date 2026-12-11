import type { ZodType } from 'astro/zod';

function storage(): Storage | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

/** Lê e valida JSON. Qualquer falha (bloqueado, corrompido, inválido) devolve o fallback. */
export function readJSON<T>(key: string, schema: ZodType<T>, fallback: T): T {
  try {
    const raw = storage()?.getItem(key);
    if (raw == null) return fallback;
    const parsed = schema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : fallback;
  } catch {
    return fallback;
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    storage()?.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento bloqueado ou cheio: ignora */
  }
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
