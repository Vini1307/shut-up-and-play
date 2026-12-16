import { Note, Scale } from 'tonal';
import { ROOTS, chordSymbol, type ChordQualityId } from './chords';
import { diatonicChords, formatDegree } from './keys';
import { noteSymbol, parseNote, spellPitchClass, toPitchClass, tonalName, type SpelledNote } from './notes';
import type { Tuning } from './tunings';

export type ScaleTypeId =
  | 'pentatonica-menor'
  | 'pentatonica-maior'
  | 'blues'
  | 'maior'
  | 'menor'
  | 'menor-harmonica'
  | 'frigio-dominante'
  | 'frigio'
  | 'dorico'
  | 'lidio'
  | 'mixolidio'
  | 'locrio'
  | 'hirajoshi'
  | 'in-sen'
  | 'iwato'
  | 'kumoijoshi'
  | 'yo';

export type ScaleGroup = 'primeiras' | 'menores' | 'modos' | 'japonesas';

export interface ScaleType {
  id: ScaleTypeId;
  name: string;
  tonal: string;
  degrees: string[];
  notesPerString: 2 | 3;
  group: ScaleGroup;
  /** Grau que dá a cor da escala, entre os 7. */
  characteristic?: string;
  /** Escala conhecida mais próxima, para comparar. */
  compareWith?: ScaleTypeId;
}

function scaleType(
  group: ScaleGroup,
  id: ScaleTypeId,
  name: string,
  tonal: string,
  degrees: string,
  extra: Pick<ScaleType, 'characteristic' | 'compareWith'> = {},
): ScaleType {
  const list = degrees.split(' ');
  return { id, name, tonal, degrees: list, notesPerString: list.length === 7 ? 3 : 2, group, ...extra };
}

/** Na ordem em que aparecem no seletor e no índice: a pentatônica menor, a 1ª de quem começa, abre a lista. */
export const SCALE_TYPES: readonly ScaleType[] = [
  scaleType('primeiras', 'pentatonica-menor', 'Pentatônica menor', 'minor pentatonic', '1 ♭3 4 5 ♭7'),
  scaleType('primeiras', 'pentatonica-maior', 'Pentatônica maior', 'major pentatonic', '1 2 3 5 6'),
  scaleType('primeiras', 'blues', 'Escala blues', 'blues', '1 ♭3 4 ♭5 5 ♭7'),
  scaleType('primeiras', 'maior', 'Escala maior', 'major', '1 2 3 4 5 6 7'),
  scaleType('primeiras', 'menor', 'Escala menor natural', 'aeolian', '1 2 ♭3 4 5 ♭6 ♭7'),
  scaleType('menores', 'menor-harmonica', 'Menor harmônica', 'harmonic minor', '1 2 ♭3 4 5 ♭6 7', {
    characteristic: '7',
    compareWith: 'menor',
  }),
  scaleType('menores', 'frigio-dominante', 'Frígio dominante', 'phrygian dominant', '1 ♭2 3 4 5 ♭6 ♭7', {
    characteristic: '3',
    compareWith: 'frigio',
  }),
  scaleType('menores', 'frigio', 'Frígio', 'phrygian', '1 ♭2 ♭3 4 5 ♭6 ♭7', {
    characteristic: '♭2',
    compareWith: 'menor',
  }),
  scaleType('modos', 'dorico', 'Dórico', 'dorian', '1 2 ♭3 4 5 6 ♭7', { characteristic: '6', compareWith: 'menor' }),
  scaleType('modos', 'lidio', 'Lídio', 'lydian', '1 2 3 ♯4 5 6 7', { characteristic: '♯4', compareWith: 'maior' }),
  scaleType('modos', 'mixolidio', 'Mixolídio', 'mixolydian', '1 2 3 4 5 6 ♭7', {
    characteristic: '♭7',
    compareWith: 'maior',
  }),
  scaleType('modos', 'locrio', 'Lócrio', 'locrian', '1 ♭2 ♭3 4 ♭5 ♭6 ♭7', {
    characteristic: '♭5',
    compareWith: 'menor',
  }),
  scaleType('japonesas', 'hirajoshi', 'Hirajoshi', 'hirajoshi', '1 2 ♭3 5 ♭6', { compareWith: 'menor' }),
  scaleType('japonesas', 'in-sen', 'In-sen', 'in-sen', '1 ♭2 4 5 ♭7', { compareWith: 'menor' }),
  scaleType('japonesas', 'iwato', 'Iwato', 'iwato', '1 ♭2 4 ♭5 ♭7', { compareWith: 'menor' }),
  scaleType('japonesas', 'kumoijoshi', 'Kumoijoshi', 'kumoijoshi', '1 ♭2 4 5 ♭6', { compareWith: 'menor' }),
  scaleType('japonesas', 'yo', 'Yo', 'ritusen', '1 2 4 5 6', { compareWith: 'maior' }),
];

const GROUP_NAMES: [ScaleGroup, string][] = [
  ['primeiras', 'Primeiras escalas'],
  ['menores', 'Menor harmônica e frígio'],
  ['modos', 'Modos gregos'],
  ['japonesas', 'Escalas japonesas'],
];

/** Os tipos por grupo, para o seletor e o índice. */
export const SCALE_GROUPS: readonly { id: ScaleGroup; name: string; types: readonly ScaleType[] }[] =
  GROUP_NAMES.map(([id, name]) => ({ id, name, types: SCALE_TYPES.filter((t) => t.group === id) }));

export function getScaleType(id: ScaleTypeId): ScaleType {
  return SCALE_TYPES.find((t) => t.id === id)!;
}

const BLUE_NOTE = '♭5';
const MAX_FRET = 24;

export function scaleNotes(tonic: SpelledNote, type: ScaleTypeId): SpelledNote[] {
  const { tonal, degrees } = getScaleType(type);
  return Scale.get(`${tonalName(tonic)} ${tonal}`).notes.map((s, i) => {
    // A ♭5 da blues vem do tonal como B𝄫, E𝄫, C♭, F♭…: grafia simples (A, D, B, E) é a que se lê.
    const p = parseNote(type === 'blues' && degrees[i] === BLUE_NOTE ? Note.simplify(s) : s);
    if (!p) throw new Error(`Nota inesperada do tonal: ${s}`);
    return p;
  });
}

/**
 * Tônica como a escala é escrita: a grafia com menos ♯ e ♭ nas notas (C♯ maior → D♭ maior, A♭
 * menor → G♯ menor), como `preferredTonic`. No empate fica a própria (a de `ROOTS`). Só a grafia
 * muda; slugs e links seguem `ROOTS`.
 */
export function scaleTonic(root: SpelledNote, type: ScaleTypeId): SpelledNote {
  const pc = toPitchClass(root);
  const count = (t: SpelledNote) => scaleNotes(t, type).reduce((sum, n) => sum + Math.abs(n.alt), 0);
  const spellings = [root, spellPitchClass(pc, 'sharp'), spellPitchClass(pc, 'flat')];
  return spellings.reduce((best, t) => (count(t) < count(best) ? t : best));
}

interface SpelledScale {
  tonic: SpelledNote;
  type: ScaleTypeId;
}

/** As notas em comum têm o mesmo nome nas duas? E♭ menor e F♯ maior soam iguais, mas não têm. */
export function sameSpelling(a: SpelledScale, b: SpelledScale): boolean {
  const symbols = new Map(scaleNotes(b.tonic, b.type).map((n) => [toPitchClass(n), noteSymbol(n)]));
  return scaleNotes(a.tonic, a.type).every((n) => (symbols.get(toPitchClass(n)) ?? noteSymbol(n)) === noteSymbol(n));
}

export interface ScaleComparison {
  base: ScaleTypeId;
  changes: { from: string; to: string; note: SpelledNote }[];
}

/** Grau por grau, o que muda da escala de `compareWith` para esta. Só entre escalas de 7 notas. */
export function compareScales(tonic: SpelledNote, type: ScaleTypeId): ScaleComparison | null {
  const { degrees, compareWith: base } = getScaleType(type);
  if (!base || degrees.length !== 7) return null;
  const from = getScaleType(base).degrees;
  const notes = scaleNotes(tonic, type);
  return {
    base,
    changes: degrees.flatMap((to, i) => (to === from[i] ? [] : [{ from: from[i]!, to, note: notes[i]! }])),
  };
}

export interface ScalePosition {
  string: number; // grave → agudo, como FretboardMarker
  fret: number;
  degree: string;
  isRoot: boolean;
  midi: number;
}

/** Classe de altura → grau ("1", "♭3"…) da escala. */
function degreeMap(tonic: SpelledNote, type: ScaleTypeId): Map<number, string> {
  const degrees = getScaleType(type).degrees;
  return new Map(scaleNotes(tonic, type).map((note, i) => [toPitchClass(note), degrees[i]!]));
}

function position(tuning: Tuning, string: number, fret: number, degree: string): ScalePosition {
  return { string, fret, degree, isRoot: degree === '1', midi: tuning.strings[string]! + fret };
}

const pc = (midi: number) => ((midi % 12) + 12) % 12;

export function neckPositions(
  tuning: Tuning,
  tonic: SpelledNote,
  type: ScaleTypeId,
  from = 0,
  to = 15,
): ScalePosition[] {
  const degrees = degreeMap(tonic, type);
  const out: ScalePosition[] = [];
  tuning.strings.forEach((open, s) => {
    for (let fret = from; fret <= to; fret++) {
      const d = degrees.get(pc(open + fret));
      if (d) out.push(position(tuning, s, fret, d));
    }
  });
  return out;
}

export interface ScaleShape {
  index: number; // começa em 1
  positions: ScalePosition[];
  frets: { from: number; to: number };
}

function withFrets(index: number, positions: ScalePosition[]): ScaleShape {
  const frets = positions.map((p) => p.fret);
  return { index, positions, frets: { from: Math.min(...frets), to: Math.max(...frets) } };
}

/** Desenhos "N notas por corda": o desenho k+1 começa na k-ésima nota da escala na corda mais grave. */
function boxShapes(tuning: Tuning, tonic: SpelledNote, type: ScaleTypeId): ScaleShape[] {
  const { notesPerString } = getScaleType(type);
  const degrees = degreeMap(tonic, type);
  const pcs = scaleNotes(tonic, type).map(toPitchClass);
  const low = tuning.strings[0]!;
  const t = (toPitchClass(tonic) - pc(low) + 12) % 12; // menor casa ≥ 0 da tônica na corda grave

  return pcs.map((notePc, k) => {
    let midi = low + t + ((notePc - pc(low + t) + 12) % 12); // ocorrência em [t, t+11]
    const positions: ScalePosition[] = [];
    tuning.strings.forEach((open, s) => {
      for (let i = 0; i < notesPerString; i++) {
        positions.push(position(tuning, s, midi - open, degrees.get(pc(midi))!));
        do midi++;
        while (!degrees.has(pc(midi)));
      }
    });
    // Mantém o desenho inteiro no braço (0–24) subindo ou descendo uma oitava.
    let shift = 0;
    if (positions.some((p) => p.fret > MAX_FRET)) shift = -12;
    else if (positions.some((p) => p.fret < 0)) shift = 12;
    const shifted = shift
      ? positions.map((p) => position(tuning, p.string, p.fret + shift, p.degree))
      : positions;
    return withFrets(k + 1, shifted);
  });
}

export function scaleShapes(tuning: Tuning, tonic: SpelledNote, type: ScaleTypeId): ScaleShape[] {
  if (type !== 'blues') return boxShapes(tuning, tonic, type);
  // Blues: desenhos da pentatônica menor + cada ♭5 que caia dentro das casas do desenho.
  const blueNote = scaleNotes(tonic, 'blues')[getScaleType('blues').degrees.indexOf(BLUE_NOTE)]!;
  const bluePc = toPitchClass(blueNote);
  return boxShapes(tuning, tonic, 'pentatonica-menor').map((shape) => {
    const extra: ScalePosition[] = [];
    tuning.strings.forEach((open, s) => {
      for (let fret = shape.frets.from; fret <= shape.frets.to; fret++) {
        if (pc(open + fret) === bluePc) extra.push(position(tuning, s, fret, BLUE_NOTE));
      }
    });
    const positions = [...shape.positions, ...extra].sort(
      (a, b) => a.string - b.string || a.fret - b.fret,
    );
    return withFrets(shape.index, positions);
  });
}

/** Escala com as mesmas notas e quantos semitons acima fica a tônica dela. */
const RELATIVE: Partial<Record<ScaleTypeId, [type: ScaleTypeId, semitones: number]>> = {
  maior: ['menor', 9],
  menor: ['maior', 3],
  'pentatonica-maior': ['pentatonica-menor', 9],
  'pentatonica-menor': ['pentatonica-maior', 3],
  'menor-harmonica': ['frigio-dominante', 7],
  'frigio-dominante': ['menor-harmonica', 5],
  frigio: ['maior', 8],
  dorico: ['maior', 10],
  lidio: ['maior', 7],
  mixolidio: ['maior', 5],
  locrio: ['maior', 1],
};

export function relativeScale(
  tonic: SpelledNote,
  type: ScaleTypeId,
): SpelledScale | null {
  const relative = RELATIVE[type];
  if (!relative) return null;
  const [relType, semitones] = relative;
  // Só existem páginas para as alturas de ROOTS (A♯ → B♭, C♭ → B): rótulo e destino batem.
  const pc = (toPitchClass(tonic) + semitones) % 12;
  return { tonic: scaleTonic(ROOTS.find((r) => toPitchClass(r.note) === pc)!.note, relType), type: relType };
}

/** De qual escala, na mesma tônica, esta é um recorte (ou um acréscimo, na blues). */
const PARENT: Partial<Record<ScaleTypeId, ScaleTypeId>> = {
  blues: 'pentatonica-menor',
  hirajoshi: 'menor',
  'in-sen': 'frigio',
  iwato: 'locrio',
  kumoijoshi: 'frigio',
  yo: 'maior',
};

export function parentScale(type: ScaleTypeId): ScaleTypeId | null {
  return PARENT[type] ?? null;
}

export interface ScaleChord {
  symbol: string;
  degree: string;
  note?: string;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

/** "♭6" + aumentado → "♭VI+"; menor e diminuto em minúsculas, como em `formatDegree`. */
function romanDegree(degree: string, quality: ChordQualityId): string {
  const roman = ROMAN[Number(degree.slice(-1)) - 1]!;
  const isMinor = quality === 'menor' || quality === 'dim';
  const suffix = { dim: '°', aum: '+', '5': '5' }[quality as string] ?? '';
  return degree.slice(0, -1) + (isMinor ? roman.toLowerCase() : roman) + suffix;
}

const TRIADS: [ChordQualityId, third: number, fifth: number][] = [
  ['maior', 4, 7],
  ['menor', 3, 7],
  ['dim', 3, 6],
  ['aum', 4, 8],
];

/** 7 notas: a tríade de cada grau, empilhando uma nota sim, outra não. */
function stackedTriads(tonic: SpelledNote, type: ScaleTypeId): ScaleChord[] {
  const { degrees } = getScaleType(type);
  const notes = scaleNotes(tonic, type);
  return notes.map((root, i) => {
    const above = (steps: number) =>
      (toPitchClass(notes[(i + steps) % notes.length]!) - toPitchClass(root) + 12) % 12;
    const triad = TRIADS.find(([, third, fifth]) => third === above(2) && fifth === above(4));
    if (!triad) throw new Error(`Tríade desconhecida no grau ${degrees[i]} de ${type}`);
    return { symbol: chordSymbol(root, triad[0]), degree: romanDegree(degrees[i]!, triad[0]) };
  });
}

/** 5 notas: tríades maiores e menores e, depois, power chords que cabem inteiros na escala. */
function chordsInside(tonic: SpelledNote, type: ScaleTypeId): ScaleChord[] {
  const { degrees } = getScaleType(type);
  const notes = scaleNotes(tonic, type);
  const pcs = new Set<number>(notes.map(toPitchClass));
  const find = (quality: ChordQualityId, intervals: number[]) =>
    notes.flatMap((root, i) =>
      intervals.every((semis) => pcs.has((toPitchClass(root) + semis) % 12))
        ? [{ step: i, symbol: chordSymbol(root, quality), degree: romanDegree(degrees[i]!, quality) }]
        : [],
    );
  const triads = [...find('maior', [4, 7]), ...find('menor', [3, 7])].sort((a, b) => a.step - b.step);
  return [...triads, ...find('5', [7])].map(({ symbol, degree }) => ({ symbol, degree }));
}

export function scaleChords(tonic: SpelledNote, type: ScaleTypeId): ScaleChord[] {
  if (type === 'maior' || type === 'menor') {
    return diatonicChords(tonic, type, 'triades').map((c) => ({
      symbol: chordSymbol(c.root, c.quality),
      degree: formatDegree(c.token),
    }));
  }
  const { group, degrees } = getScaleType(type);
  if (group !== 'primeiras') return degrees.length === 7 ? stackedTriads(tonic, type) : chordsInside(tonic, type);
  // I, IV, V e vi tirados da escala maior/menor natural da mesma tônica.
  const isMajor = type === 'pentatonica-maior';
  const s = scaleNotes(tonic, isMajor ? 'maior' : 'menor');
  const chord = (step: number, quality: ChordQualityId, degree: string, note?: string): ScaleChord => ({
    symbol: chordSymbol(s[step - 1]!, quality),
    degree,
    ...(note ? { note } : {}),
  });
  const sevenths = [chord(1, '7', 'I7', 'blues'), chord(4, '7', 'IV7', 'blues'), chord(5, '7', 'V7', 'blues')];
  if (isMajor) {
    return [chord(1, 'maior', 'I'), chord(4, 'maior', 'IV'), chord(5, 'maior', 'V'), chord(6, 'menor', 'vi')];
  }
  if (type === 'pentatonica-menor') {
    return [chord(1, 'menor', 'i'), chord(4, 'menor', 'iv'), chord(5, 'menor', 'v'), ...sevenths];
  }
  return [
    ...sevenths.map(({ symbol, degree }) => ({ symbol, degree })),
    chord(1, '5', 'I5'),
    chord(4, '5', 'IV5'),
    chord(5, '5', 'V5'),
  ];
}
