import { Chord } from 'tonal';
import { noteSymbol, notePt, parseNote, tonalName, type SpelledNote } from './notes';

export type ChordQualityId =
  | 'maior'
  | 'menor'
  | 'dim'
  | 'aum'
  | '5'
  | '7'
  | '7m'
  | 'm7'
  | 'm7b5'
  | 'dim7'
  | 'sus2'
  | 'sus4'
  | 'add9'
  | '9'
  | '11'
  | '13'
  | '7-sustenido-9';

export interface ChordQuality {
  id: ChordQualityId;
  tonal: string; // símbolo que o tonal entende
  symbol: string; // símbolo BR exibido
  namePt: string;
  formula: string[];
  group: 'triade' | 'power' | 'tetrade' | 'sus-add' | 'extensao';
  omittable: string[]; // graus que a digitação pode omitir
}

function q(
  id: ChordQualityId,
  tonal: string,
  symbol: string,
  namePt: string,
  formula: string,
  group: ChordQuality['group'],
  omittable: string[] = [],
): ChordQuality {
  return { id, tonal, symbol, namePt, formula: formula.split(' '), group, omittable };
}

export const CHORD_QUALITIES: readonly ChordQuality[] = [
  q('maior', '', '', 'maior', '1 3 5', 'triade'),
  q('menor', 'm', 'm', 'menor', '1 ♭3 5', 'triade'),
  q('dim', 'dim', 'dim', 'diminuto', '1 ♭3 ♭5', 'triade'),
  q('aum', 'aug', '+', 'aumentado', '1 3 ♯5', 'triade'),
  q('5', '5', '5', 'com quinta (power chord)', '1 5', 'power'),
  q('7', '7', '7', 'com sétima', '1 3 5 ♭7', 'tetrade', ['5']),
  q('7m', 'maj7', '7M', 'com sétima maior', '1 3 5 7', 'tetrade', ['5']),
  q('m7', 'm7', 'm7', 'menor com sétima', '1 ♭3 5 ♭7', 'tetrade', ['5']),
  q('m7b5', 'm7b5', 'm7(♭5)', 'meio-diminuto', '1 ♭3 ♭5 ♭7', 'tetrade'),
  q('dim7', 'dim7', '°7', 'diminuto com sétima', '1 ♭3 ♭5 𝄫7', 'tetrade'),
  q('sus2', 'sus2', 'sus2', 'com segunda suspensa', '1 2 5', 'sus-add'),
  q('sus4', 'sus4', 'sus4', 'com quarta suspensa', '1 4 5', 'sus-add'),
  q('add9', 'add9', 'add9', 'com nona adicionada', '1 3 5 9', 'sus-add', ['5']),
  q('9', '9', '9', 'com nona', '1 3 5 ♭7 9', 'extensao', ['5']),
  q('11', '11', '11', 'com décima primeira', '1 5 ♭7 9 11', 'extensao', ['5', '9']),
  q('13', '13', '13', 'com décima terceira', '1 3 5 ♭7 9 13', 'extensao', ['5', '9']),
  q('7-sustenido-9', '7#9', '7(♯9)', 'com sétima e nona aumentada', '1 3 5 ♭7 ♯9', 'extensao', ['5']),
];

const BY_ID = new Map<string, ChordQuality>(CHORD_QUALITIES.map((c) => [c.id, c]));

export function getQuality(id: ChordQualityId): ChordQuality {
  const c = BY_ID.get(id);
  if (!c) throw new Error(`Tipo de acorde desconhecido: ${id}`);
  return c;
}
const quality = getQuality;

/** Tipos com página própria no MVP (os de extensão ficam para o V2). */
export const MVP_QUALITY_IDS: readonly ChordQualityId[] = [
  'maior', 'menor', 'dim', 'aum', '5', '7', '7m', 'm7', 'm7b5', 'dim7', 'sus2', 'sus4', 'add9',
];

const ROOT_DEFS: [string, string][] = [
  ['do', 'C'],
  ['do-sustenido', 'C#'],
  ['re', 'D'],
  ['mi-bemol', 'Eb'],
  ['mi', 'E'],
  ['fa', 'F'],
  ['fa-sustenido', 'F#'],
  ['sol', 'G'],
  ['la-bemol', 'Ab'],
  ['la', 'A'],
  ['si-bemol', 'Bb'],
  ['si', 'B'],
];

export const ROOTS: readonly { slug: string; note: SpelledNote }[] = ROOT_DEFS.map(
  ([slug, s]) => ({ slug, note: parseNote(s)! }),
);

export function chordNotes(root: SpelledNote, id: ChordQualityId): SpelledNote[] {
  const chord = Chord.getChord(quality(id).tonal, tonalName(root));
  return chord.notes.map((n) => {
    const p = parseNote(n);
    if (!p) throw new Error(`Nota inesperada do tonal: ${n}`);
    return p;
  });
}

export function chordSymbol(root: SpelledNote, id: ChordQualityId): string {
  return noteSymbol(root) + quality(id).symbol;
}

export function chordNamePt(root: SpelledNote, id: ChordQualityId): string {
  return `${notePt(root)} ${quality(id).namePt}`;
}

const SUFFIXES = new Map<string, ChordQualityId>();
function syn(id: ChordQualityId, ...list: string[]): void {
  for (const s of list) SUFFIXES.set(s, id);
}
syn('maior', '', 'M', 'maj');
syn('menor', 'm', 'min', '-');
syn('dim', 'dim');
syn('aum', 'aug', '+', '5+', '(#5)');
syn('5', '5');
syn('7', '7');
syn('7m', '7M', 'M7', 'maj7', '7+', 'Δ', 'Δ7');
syn('m7', 'm7', 'min7', '-7');
syn('m7b5', 'm7b5', 'm7(b5)', 'ø', 'ø7');
syn('dim7', 'dim7', '°7', 'º7', '°', 'º', 'o7');
syn('sus2', 'sus2', '2');
syn('sus4', 'sus4', 'sus', '4');
syn('add9', 'add9', '(9)', 'add2');
syn('9', '9', '7(9)');
syn('11', '11');
syn('13', '13');
syn('7-sustenido-9', '7#9', '7(#9)');

function lookupSuffix(raw: string): ChordQualityId | null {
  const s = raw.replace(/♯/g, '#').replace(/♭/g, 'b').replace(/\s+/g, '');
  const direct = SUFFIXES.get(s);
  if (direct) return direct;
  return SUFFIXES.get(s.replace(/[()]/g, '')) ?? null;
}

export function parseChordSymbol(
  input: string,
): { root: SpelledNote; quality: ChordQualityId } | null {
  const s = input.trim();
  for (let len = s.length; len >= 1; len--) {
    const root = parseNote(s.slice(0, len));
    if (!root) continue;
    const id = lookupSuffix(s.slice(len));
    if (id) return { root, quality: id };
  }
  return null;
}
