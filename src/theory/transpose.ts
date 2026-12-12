import { chordSymbol, parseChordSymbol, type ChordQualityId } from './chords';
import { preferredTonic, spellInKey, type Mode } from './keys';
import {
  noteSymbol,
  parseNote,
  spellPitchClass,
  toPitchClass,
  type PitchClass,
  type SpelledNote,
} from './notes';

export type LineToken =
  | {
      kind: 'chord';
      original: string;
      root: SpelledNote;
      quality: ChordQualityId;
      bass: SpelledNote | null;
    }
  | { kind: 'text'; original: string };

function parseToken(s: string): LineToken {
  const [head = '', bassPart, ...extra] = s.split('/');
  if (extra.length === 0) {
    const chord = parseChordSymbol(head);
    if (chord) {
      if (bassPart === undefined) return { kind: 'chord', original: s, ...chord, bass: null };
      const bass = parseNote(bassPart);
      if (bass) return { kind: 'chord', original: s, ...chord, bass };
    }
  }
  return { kind: 'text', original: s };
}

/** Separa em espaços e `|`, mantendo os separadores; juntar os `original` devolve a entrada. */
export function parseChordLine(text: string): LineToken[] {
  return text
    .split(/(\s+|\|)/)
    .filter((s) => s !== '')
    .map((s) => (/^(\s+|\|)$/.test(s) ? { kind: 'text', original: s } : parseToken(s)));
}

const MINOR_QUALITIES: readonly ChordQualityId[] = ['menor', 'm7', 'm7b5'];

function shift(n: SpelledNote, semitones: number): PitchClass {
  return ((((toPitchClass(n) + semitones) % 12) + 12) % 12) as PitchClass;
}

export function transposeTokens(
  tokens: LineToken[],
  semitones: number,
  accidentals: 'auto' | 'sharp' | 'flat',
): LineToken[] {
  const first = tokens.find((t) => t.kind === 'chord');
  if (!first) return tokens;
  const mode: Mode = MINOR_QUALITIES.includes(first.quality) ? 'menor' : 'maior';
  const tonic = preferredTonic(shift(first.root, semitones), mode);
  const spell = (n: SpelledNote): SpelledNote => {
    const pc = shift(n, semitones);
    return accidentals === 'auto' ? spellInKey(pc, tonic, mode) : spellPitchClass(pc, accidentals);
  };
  return tokens.map((t) =>
    t.kind === 'chord'
      ? { ...t, root: spell(t.root), bass: t.bass && spell(t.bass) }
      : t,
  );
}

export function tokenSymbol(t: LineToken): string {
  if (t.kind === 'text') return t.original;
  return chordSymbol(t.root, t.quality) + (t.bass ? `/${noteSymbol(t.bass)}` : '');
}

const n = (letter: SpelledNote['letter']): SpelledNote => ({ letter, alt: 0 });
export const EASY_SHAPES: { root: SpelledNote; quality: ChordQualityId }[] = [
  ...(['C', 'A', 'G', 'E', 'D'] as const).map((l) => ({ root: n(l), quality: 'maior' as const })),
  ...(['A', 'E', 'D'] as const).map((l) => ({ root: n(l), quality: 'menor' as const })),
  ...(['A', 'B', 'C', 'D', 'E', 'G'] as const).map((l) => ({ root: n(l), quality: '7' as const })),
  ...(['A', 'E', 'D'] as const).map((l) => ({ root: n(l), quality: 'm7' as const })),
];

export interface CapoOption {
  capo: number;
  shapes: string[];
  easy: number;
}

/** Formas tocadas com o capotraste: tom que soa menos o capo e a afinação, em ♯, na ordem dada. */
export function capoShapes(
  chords: { root: SpelledNote; quality: ChordQualityId }[],
  capo: number,
  tuningOffset = 0,
): { root: SpelledNote; quality: ChordQualityId }[] {
  return chords.map((c) => ({
    root: spellPitchClass(shift(c.root, -capo - tuningOffset), 'sharp'),
    quality: c.quality,
  }));
}

export function capoSuggestions(
  chords: { root: SpelledNote; quality: ChordQualityId }[],
  opts: { tuningOffset?: number; maxCapo?: number } = {},
): CapoOption[] {
  const { tuningOffset = 0, maxCapo = 7 } = opts;
  const options: CapoOption[] = [];
  for (let capo = 0; capo <= maxCapo; capo++) {
    const shapes = capoShapes(chords, capo, tuningOffset);
    const easy = shapes.filter((s) =>
      EASY_SHAPES.some((e) => e.quality === s.quality && toPitchClass(e.root) === toPitchClass(s.root)),
    ).length;
    options.push({ capo, shapes: shapes.map((s) => chordSymbol(s.root, s.quality)), easy });
  }
  return options.sort((a, b) => b.easy - a.easy || a.capo - b.capo).slice(0, 3);
}
