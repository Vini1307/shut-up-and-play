/**
 * Som exclusivo (quiz de ouvido): quem toca por aqui cala o som exclusivo anterior, inclusive as
 * notas agendadas que ainda não começaram e o pedido que ainda carrega. O motor lê o sinal do
 * pedido em curso; quem chama `playNotes` direto (escalas, intervalos) não tem sinal e toca como
 * sempre. Fica fora do motor para ser leve e para calar sem carregar o Tone.js.
 */
let current: AbortController | null = null;
let requested: AbortSignal | null = null;

/**
 * Cala o som exclusivo anterior e roda `request`, que deve chamar `playNotes` ou `playChords` de
 * forma síncrona. `silence` cala só este som: se outro já tomou o lugar, não faz nada.
 */
export function playExclusive<T>(request: () => T): { result: T; silence: () => void } {
  current?.abort();
  const mine = new AbortController();
  current = mine;
  requested = mine.signal;
  try {
    return { result: request(), silence: () => mine.abort() };
  } finally {
    requested = null;
  }
}

/** Sinal do pedido exclusivo em curso; `null` fora de `playExclusive`. */
export const exclusiveSignal = (): AbortSignal | null => requested;
