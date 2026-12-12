import { midiToNote, noteSymbol, type Midi } from './notes';

export type TuningId =
  | 'padrao'
  | 'meio-tom-abaixo'
  | 'd-padrao'
  | 'do-padrao'
  | 'si-padrao'
  | 'drop-d'
  | 'drop-c-sustenido'
  | 'drop-c'
  | 'drop-b'
  | 'drop-a'
  | 'open-g'
  | 'open-d'
  | 'open-e'
  | '7-cordas-padrao'
  | '7-cordas-la';

export interface Tuning {
  readonly id: TuningId;
  readonly name: string;
  readonly aliases: readonly string[];
  readonly strings: readonly Midi[]; // da corda mais grave para a mais aguda; length 6 ou 7
  readonly family: 'padrao' | 'abaixada' | 'drop' | 'aberta' | '7-cordas';
  readonly heavierStrings: boolean; // avisar "precisa de cordas mais grossas"
  readonly spelling: 'sharp' | 'flat'; // grafia usada em tuningLabel
}

function tuning(t: Tuning): Readonly<Tuning> {
  return Object.freeze({
    ...t,
    aliases: Object.freeze([...t.aliases]),
    strings: Object.freeze([...t.strings]),
  });
}

export const TUNINGS: readonly Tuning[] = Object.freeze([
  tuning({ id: 'padrao', name: 'Padrão', aliases: [], strings: [40, 45, 50, 55, 59, 64], family: 'padrao', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: 'meio-tom-abaixo', name: 'Meio tom abaixo (E♭)', aliases: ['mi-bemol'], strings: [39, 44, 49, 54, 58, 63], family: 'abaixada', heavierStrings: false, spelling: 'flat' }),
  tuning({ id: 'd-padrao', name: 'Um tom abaixo (D padrão)', aliases: ['um-tom-abaixo'], strings: [38, 43, 48, 53, 57, 62], family: 'abaixada', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: 'do-padrao', name: 'Dó padrão', aliases: [], strings: [36, 41, 46, 51, 55, 60], family: 'abaixada', heavierStrings: true, spelling: 'flat' }),
  tuning({ id: 'si-padrao', name: 'Si padrão', aliases: [], strings: [35, 40, 45, 50, 54, 59], family: 'abaixada', heavierStrings: true, spelling: 'sharp' }),
  tuning({ id: 'drop-d', name: 'Drop D', aliases: [], strings: [38, 45, 50, 55, 59, 64], family: 'drop', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: 'drop-c-sustenido', name: 'Drop C♯ (= Drop D♭)', aliases: ['drop-d-bemol'], strings: [37, 44, 49, 54, 58, 63], family: 'drop', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: 'drop-c', name: 'Drop C', aliases: [], strings: [36, 43, 48, 53, 57, 62], family: 'drop', heavierStrings: true, spelling: 'sharp' }),
  tuning({ id: 'drop-b', name: 'Drop B', aliases: [], strings: [35, 42, 47, 52, 56, 61], family: 'drop', heavierStrings: true, spelling: 'sharp' }),
  tuning({ id: 'drop-a', name: 'Drop A', aliases: [], strings: [33, 40, 45, 50, 54, 59], family: 'drop', heavierStrings: true, spelling: 'sharp' }),
  tuning({ id: 'open-g', name: 'Open G', aliases: [], strings: [38, 43, 50, 55, 59, 62], family: 'aberta', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: 'open-d', name: 'Open D', aliases: [], strings: [38, 45, 50, 54, 57, 62], family: 'aberta', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: 'open-e', name: 'Open E', aliases: [], strings: [40, 47, 52, 56, 59, 64], family: 'aberta', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: '7-cordas-padrao', name: '7 cordas padrão', aliases: [], strings: [35, 40, 45, 50, 55, 59, 64], family: '7-cordas', heavierStrings: false, spelling: 'sharp' }),
  tuning({ id: '7-cordas-la', name: '7 cordas em Lá', aliases: [], strings: [33, 38, 43, 48, 53, 57, 62], family: '7-cordas', heavierStrings: true, spelling: 'sharp' }),
]);

export const TUNING_IDS: readonly TuningId[] = Object.freeze(TUNINGS.map((t) => t.id));

// Map (e não objeto literal): chaves do protótipo como 'constructor' não casam.
const BY_KEY: ReadonlyMap<string, Tuning> = new Map(
  TUNINGS.flatMap((t) => [t.id, ...t.aliases].map((k) => [k, t] as const)),
);

export function getTuning(idOrAlias: string): Tuning | undefined {
  return BY_KEY.get(idOrAlias);
}

export function tuningLabel(t: Tuning): string {
  return t.strings
    .map((m) => noteSymbol(midiToNote(m, t.spelling).note))
    .join(' ');
}

/** Desvio em semitons para o padrão quando as 6 cordas mudam por igual; senão null. */
export function uniformOffset(t: Tuning): number | null {
  const std = getTuning('padrao')!;
  if (t.strings.length !== std.strings.length) return null;
  const d = t.strings[0]! - std.strings[0]!;
  return t.strings.every((m, i) => m - std.strings[i]! === d) ? d : null;
}
