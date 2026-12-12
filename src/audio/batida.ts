/** D = para baixo, U = para cima, x = abafado (para baixo, som curto), . = pausa (a mão passa sem tocar). */
export type StrumSymbol = 'D' | 'U' | 'x' | '.';

export interface BatidaSlot {
  timeSec: number;
  symbol: StrumSymbol;
  beat: number;
  /** Colcheia no tempo (par): onde soa o clique. */
  onBeat: boolean;
}

const MIN_SYMBOLS = 4;
const MAX_SYMBOLS = 16;
const SYMBOLS = new Set<string>(['D', 'U', 'x', '.']);

/** Lê uma batida como `D D U U D U` ou `D.DU.UDU`; de 4 a 16 símbolos, senão `null`. */
export function parseStrumPattern(p: string): StrumSymbol[] | null {
  const chars = [...p.replace(/\s/g, '')];
  if (chars.length < MIN_SYMBOLS || chars.length > MAX_SYMBOLS) return null;
  if (!chars.every((c) => SYMBOLS.has(c))) return null;
  return chars as StrumSymbol[];
}

/** Uma colcheia por símbolo (2 por tempo); tamanho ímpar completa o último tempo com pausa. */
export function batidaSchedule(
  pattern: StrumSymbol[],
  opts: { bpm: number },
): { slots: BatidaSlot[]; durationSec: number } {
  const eighthSec = 60 / opts.bpm / 2;
  const symbols: StrumSymbol[] = pattern.length % 2 === 0 ? pattern : [...pattern, '.'];
  const slots = symbols.map((symbol, i) => ({
    timeSec: i * eighthSec,
    symbol,
    beat: Math.floor(i / 2),
    onBeat: i % 2 === 0,
  }));
  return { slots, durationSec: symbols.length * eighthSec };
}
