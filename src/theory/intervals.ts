import { Note } from 'tonal';
import { parseNote, spellPitchClass, tonalName, toPitchClass, type SpelledNote } from './notes';
import type { Tuning } from './tunings';

export type IntervalId =
  | 'segunda-menor'
  | 'segunda-maior'
  | 'terca-menor'
  | 'terca-maior'
  | 'quarta-justa'
  | 'tritono'
  | 'quinta-justa'
  | 'sexta-menor'
  | 'sexta-maior'
  | 'setima-menor'
  | 'setima-maior'
  | 'oitava';

export interface IntervalInfo {
  id: IntervalId;
  short: string;
  name: string;
  semitones: number;
  tonal: string;
}

export const INTERVALS: readonly IntervalInfo[] = [
  { id: 'segunda-menor', short: '2m', name: 'Segunda menor', semitones: 1, tonal: '2m' },
  { id: 'segunda-maior', short: '2M', name: 'Segunda maior', semitones: 2, tonal: '2M' },
  { id: 'terca-menor', short: '3m', name: 'Terça menor', semitones: 3, tonal: '3m' },
  { id: 'terca-maior', short: '3M', name: 'Terça maior', semitones: 4, tonal: '3M' },
  { id: 'quarta-justa', short: '4J', name: 'Quarta justa', semitones: 5, tonal: '4P' },
  { id: 'tritono', short: '4aum/5dim', name: 'Trítono', semitones: 6, tonal: '5d' },
  { id: 'quinta-justa', short: '5J', name: 'Quinta justa', semitones: 7, tonal: '5P' },
  { id: 'sexta-menor', short: '6m', name: 'Sexta menor', semitones: 8, tonal: '6m' },
  { id: 'sexta-maior', short: '6M', name: 'Sexta maior', semitones: 9, tonal: '6M' },
  { id: 'setima-menor', short: '7m', name: 'Sétima menor', semitones: 10, tonal: '7m' },
  { id: 'setima-maior', short: '7M', name: 'Sétima maior', semitones: 11, tonal: '7M' },
  { id: 'oitava', short: '8ª', name: 'Oitava', semitones: 12, tonal: '8P' },
];

export function getInterval(id: IntervalId): IntervalInfo {
  return INTERVALS.find((i) => i.id === id)!;
}

/**
 * Tônica e nota do intervalo, com a grafia da tônica escolhida para a letra da nota sair certa.
 * Lá♭ + segunda menor daria Si𝄫; então a tônica vira Sol♯ e a nota, Lá (Sol♯ → Lá é segunda menor).
 * Se nenhuma grafia evita o dobrado, a nota fica simplificada (sem 𝄪/𝄫), com a altura certa.
 */
export function spelledInterval(root: SpelledNote, id: IntervalId): { root: SpelledNote; target: SpelledNote } {
  const { tonal } = getInterval(id);
  const pc = toPitchClass(root);
  for (const r of [root, spellPitchClass(pc, 'sharp'), spellPitchClass(pc, 'flat')]) {
    const p = parseNote(Note.transpose(tonalName(r), tonal));
    if (p && Math.abs(p.alt) < 2) return { root: r, target: p };
  }
  const name = Note.transpose(tonalName(root), tonal);
  const simple = parseNote(Note.simplify(name));
  if (!simple) throw new Error(`Nota inesperada do tonal: ${name}`);
  return { root, target: simple };
}

/** Nota acima da tônica pelo intervalo; sem 𝄪/𝄫 (E♯, B♯, C♭ e F♭ ficam como o tonal soletra). */
export function intervalNote(root: SpelledNote, id: IntervalId): SpelledNote {
  return spelledInterval(root, id).target;
}

export interface IntervalTarget {
  string: number; // grave → agudo, como FretboardMarker
  fret: number;
  fretOffset: number; // casa do alvo − casa da tônica
  stringOffset: number; // índice da corda do alvo − o da tônica
  midi: number;
  text: string;
}

export interface IntervalShape {
  rootString: number;
  rootFret: number;
  rootMidi: number;
  targets: IntervalTarget[];
  frets: { from: number; to: number };
  label: string;
}

const MAX_FRET = 24;
const MAX_REACH = 4;
const SHAPE_STRINGS = 2;
const STRINGS_ABOVE = 3;

const pc = (midi: number) => ((midi % 12) + 12) % 12;

function relativeText(offset: number): string {
  if (offset === 0) return 'na mesma casa';
  const n = Math.abs(offset);
  const frets = n === 1 ? '1 casa' : `${n} casas`;
  return `${frets} ${offset > 0 ? 'à frente' : 'atrás'}`;
}

export function intervalShapes(tuning: Tuning, root: SpelledNote, id: IntervalId): IntervalShape[] {
  const { semitones } = getInterval(id);
  const rootPc = toPitchClass(root);
  const total = tuning.strings.length;
  const shapes: IntervalShape[] = [];

  for (let s = 0; s < Math.min(SHAPE_STRINGS, total); s++) {
    const open = tuning.strings[s]!;
    const rootFret = (rootPc - pc(open) + 12) % 12; // menor casa em 0–11
    const rootMidi = open + rootFret;
    const targetMidi = rootMidi + semitones;
    const targets: IntervalTarget[] = [];

    for (let t = s + 1; t <= Math.min(s + STRINGS_ABOVE, total - 1); t++) {
      const fret = targetMidi - tuning.strings[t]!;
      if (fret < 0 || Math.abs(fret - rootFret) > MAX_REACH) continue;
      const fretOffset = fret - rootFret;
      targets.push({
        string: t,
        fret,
        fretOffset,
        stringOffset: t - s,
        midi: targetMidi,
        text: `Corda ${total - t}, casa ${fret}: ${relativeText(fretOffset)}`,
      });
    }

    const sameFret = rootFret + semitones;
    if (sameFret <= MAX_FRET) {
      targets.push({
        string: s,
        fret: sameFret,
        fretOffset: semitones,
        stringOffset: 0,
        midi: targetMidi,
        text: `Mesma corda, casa ${sameFret}: ${relativeText(semitones)}`,
      });
    }

    const frets = [rootFret, ...targets.map((x) => x.fret)];
    shapes.push({
      rootString: s,
      rootFret,
      rootMidi,
      targets,
      frets: { from: Math.max(0, Math.min(...frets) - 1), to: Math.min(MAX_FRET, Math.max(...frets) + 1) },
      label: `Tônica na corda ${total - s}`,
    });
  }
  return shapes;
}
