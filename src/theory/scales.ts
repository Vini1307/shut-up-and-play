import { Key, Note, Scale } from 'tonal';
import { ROOTS, chordSymbol, type ChordQualityId } from './chords';
import { diatonicChords, formatDegree } from './keys';
import { parseNote, toPitchClass, tonalName, type SpelledNote } from './notes';
import type { Tuning } from './tunings';

export type ScaleTypeId = 'maior' | 'menor' | 'pentatonica-menor' | 'pentatonica-maior' | 'blues';

export interface ScaleType {
  id: ScaleTypeId;
  name: string;
  tonal: string;
  degrees: string[];
  notesPerString: 2 | 3;
}

export const SCALE_TYPES: readonly ScaleType[] = [
  { id: 'maior', name: 'Escala maior', tonal: 'major', degrees: ['1', '2', '3', '4', '5', '6', '7'], notesPerString: 3 },
  { id: 'menor', name: 'Escala menor natural', tonal: 'aeolian', degrees: ['1', '2', '♭3', '4', '5', '♭6', '♭7'], notesPerString: 3 },
  { id: 'pentatonica-menor', name: 'Pentatônica menor', tonal: 'minor pentatonic', degrees: ['1', '♭3', '4', '5', '♭7'], notesPerString: 2 },
  { id: 'pentatonica-maior', name: 'Pentatônica maior', tonal: 'major pentatonic', degrees: ['1', '2', '3', '5', '6'], notesPerString: 2 },
  { id: 'blues', name: 'Escala blues', tonal: 'blues', degrees: ['1', '♭3', '4', '♭5', '5', '♭7'], notesPerString: 2 },
];

export function getScaleType(id: ScaleTypeId): ScaleType {
  return SCALE_TYPES.find((t) => t.id === id)!;
}

const BLUE_NOTE = '♭5';
const MAX_FRET = 24;

export function scaleNotes(tonic: SpelledNote, type: ScaleTypeId): SpelledNote[] {
  const { tonal, degrees } = getScaleType(type);
  return Scale.get(`${tonalName(tonic)} ${tonal}`).notes.map((s, i) => {
    // A ♭5 da blues vem do tonal como B𝄫, E𝄫, C♭, F♭…: grafia simples (A, D, B, E) é a que se lê.
    const p = parseNote(degrees[i] === BLUE_NOTE ? Note.simplify(s) : s);
    if (!p) throw new Error(`Nota inesperada do tonal: ${s}`);
    return p;
  });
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

const RELATIVE: Partial<Record<ScaleTypeId, ScaleTypeId>> = {
  maior: 'menor',
  menor: 'maior',
  'pentatonica-maior': 'pentatonica-menor',
  'pentatonica-menor': 'pentatonica-maior',
};

export function relativeScale(
  tonic: SpelledNote,
  type: ScaleTypeId,
): { tonic: SpelledNote; type: ScaleTypeId } | null {
  const relType = RELATIVE[type];
  if (!relType) return null;
  const t = tonalName(tonic);
  const isMajor = type === 'maior' || type === 'pentatonica-maior';
  const name = isMajor ? Key.majorKey(t).minorRelative : Key.minorKey(t).relativeMajor;
  const relTonic = parseNote(name);
  if (!relTonic) throw new Error(`Relativa inesperada do tonal: ${name}`);
  // Só existem páginas para a grafia de ROOTS (A♯ → B♭, C♭ → B): rótulo e destino batem.
  const pc = toPitchClass(relTonic);
  return { tonic: ROOTS.find((r) => toPitchClass(r.note) === pc)!.note, type: relType };
}

export interface ScaleChord {
  symbol: string;
  degree: string;
  note?: string;
}

export function scaleChords(tonic: SpelledNote, type: ScaleTypeId): ScaleChord[] {
  if (type === 'maior' || type === 'menor') {
    return diatonicChords(tonic, type, 'triades').map((c) => ({
      symbol: chordSymbol(c.root, c.quality),
      degree: formatDegree(c.token),
    }));
  }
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
