import { Key } from 'tonal';
import { ROOTS, chordSymbol, type ChordQualityId } from './chords';
import {
  notePt,
  parseNote,
  spellPitchClass,
  toPitchClass,
  tonalName,
  type Alt,
  type Letter,
  type PitchClass,
  type SpelledNote,
} from './notes';

export type Mode = 'maior' | 'menor';
export type HarmonicFunction = 'T' | 'SD' | 'D';
export type Step = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Degree {
  accidental: -1 | 0 | 1;
  step: Step;
  quality: ChordQualityId;
}

const ROMAN_STEP: Record<string, Step> = {
  I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7,
};
const LOWER_SUFFIX: Record<string, ChordQualityId> = {
  '': 'menor', '7': 'm7', o: 'dim', o7: 'dim7', '7b5': 'm7b5', '5': '5',
};
const UPPER_SUFFIX: Record<string, ChordQualityId> = {
  '': 'maior', '7': '7', '7M': '7m', '+': 'aum', '5': '5',
};
const DEGREE_RE = /^(b|#)?(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)(.*)$/;

export function parseDegree(token: string): Degree | null {
  const m = DEGREE_RE.exec(token);
  if (!m) return null;
  const roman = m[2]!;
  const suffix = m[3]!;
  const upper = roman === roman.toUpperCase();
  const table = upper ? UPPER_SUFFIX : LOWER_SUFFIX;
  if (!Object.hasOwn(table, suffix)) return null;
  return {
    accidental: m[1] === 'b' ? -1 : m[1] === '#' ? 1 : 0,
    step: ROMAN_STEP[roman.toUpperCase()]!,
    quality: table[suffix]!,
  };
}

export function formatDegree(token: string): string {
  const m = DEGREE_RE.exec(token);
  if (!m || !parseDegree(token)) return token;
  const acc = m[1] === 'b' ? '♭' : m[1] === '#' ? '♯' : '';
  const suffix = m[3]!.replace('7b5', 'ø7').replace('o', '°');
  return acc + m[2]! + suffix;
}

function scaleOf(tonic: SpelledNote, mode: Mode): readonly string[] {
  const t = tonalName(tonic);
  return mode === 'maior' ? Key.majorKey(t).scale : Key.minorKey(t).natural.scale;
}

function signedAlteration(tonic: SpelledNote, mode: Mode): number {
  const t = tonalName(tonic);
  return mode === 'maior' ? Key.majorKey(t).alteration : Key.minorKey(t).alteration;
}

export function degreeToChord(
  token: string,
  tonic: SpelledNote,
  mode: Mode,
): { root: SpelledNote; quality: ChordQualityId } | null {
  const d = parseDegree(token);
  if (!d) return null;
  const base = parseNote(scaleOf(tonic, mode)[d.step - 1]!);
  if (!base) return null;
  const alt = base.alt + d.accidental;
  if (alt < -2 || alt > 2) return null;
  return { root: { letter: base.letter, alt: alt as Alt }, quality: d.quality };
}

export interface DiatonicChord {
  step: Step;
  token: string;
  root: SpelledNote;
  quality: ChordQualityId;
  fn: HarmonicFunction;
}

const TOKENS: Record<Mode, Record<'triades' | 'tetrades', string[]>> = {
  maior: {
    triades: ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'viio'],
    tetrades: ['I7M', 'ii7', 'iii7', 'IV7M', 'V7', 'vi7', 'vii7b5'],
  },
  menor: {
    triades: ['i', 'iio', 'III', 'iv', 'v', 'VI', 'VII'],
    tetrades: ['i7', 'ii7b5', 'III7M', 'iv7', 'v7', 'VI7M', 'VII7'],
  },
};

export function diatonicChords(
  tonic: SpelledNote,
  mode: Mode,
  kind: 'triades' | 'tetrades',
): DiatonicChord[] {
  const t = tonalName(tonic);
  const fns =
    mode === 'maior'
      ? Key.majorKey(t).chordsHarmonicFunction
      : Key.minorKey(t).natural.chordsHarmonicFunction;
  return TOKENS[mode][kind].map((token, i) => {
    const c = degreeToChord(token, tonic, mode)!;
    return {
      step: (i + 1) as Step,
      token,
      root: c.root,
      quality: c.quality,
      fn: fns[i] as HarmonicFunction,
    };
  });
}

export function keyAccidentalCount(tonic: SpelledNote, mode: Mode): number {
  return Math.abs(signedAlteration(tonic, mode));
}

const LETTERS: Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];

export function keyTonics(mode: Mode): SpelledNote[] {
  const out: SpelledNote[] = [];
  for (const letter of LETTERS) {
    for (const alt of [-1, 0, 1] as const) {
      const note = { letter, alt };
      if (keyAccidentalCount(note, mode) <= 7) out.push(note);
    }
  }
  return out;
}

export function preferredTonic(pc: PitchClass, mode: Mode): SpelledNote {
  const rootNote = ROOTS.find((r) => toPitchClass(r.note) === pc)!.note;
  const candidates = keyTonics(mode).filter((t) => toPitchClass(t) === pc);
  const score = (t: SpelledNote) =>
    keyAccidentalCount(t, mode) * 2 + (t.letter === rootNote.letter && t.alt === rootNote.alt ? 0 : 1);
  return candidates.reduce((best, t) => (score(t) < score(best) ? t : best));
}

export function alternateTonic(tonic: SpelledNote, mode: Mode): SpelledNote | null {
  const pc = toPitchClass(tonic);
  return (
    keyTonics(mode).find(
      (t) => toPitchClass(t) === pc && !(t.letter === tonic.letter && t.alt === tonic.alt),
    ) ?? null
  );
}

const SLUG_LETTER: Record<Letter, string> = {
  C: 'do', D: 're', E: 'mi', F: 'fa', G: 'sol', A: 'la', B: 'si',
};
const SLUG_ALT: Partial<Record<Alt, string>> = { [-1]: '-bemol', 1: '-sustenido' };

export function keySlug(n: SpelledNote): string {
  return SLUG_LETTER[n.letter] + (SLUG_ALT[n.alt] ?? '');
}

export function parseKeySlug(slug: string): SpelledNote | null {
  for (const letter of LETTERS) {
    for (const alt of [-1, 0, 1] as const) {
      const n = { letter, alt };
      if (keySlug(n) === slug) return n;
    }
  }
  return null;
}

export function keyNamePt(tonic: SpelledNote, mode: Mode): string {
  const q: ChordQualityId = mode === 'maior' ? 'maior' : 'menor';
  return `${notePt(tonic)} ${mode} (${chordSymbol(tonic, q)})`;
}

export function spellInKey(pc: PitchClass, tonic: SpelledNote, mode: Mode): SpelledNote {
  for (const name of scaleOf(tonic, mode)) {
    const n = parseNote(name);
    if (n && toPitchClass(n) === pc) return n;
  }
  return spellPitchClass(pc, signedAlteration(tonic, mode) <= 0 ? 'flat' : 'sharp');
}
