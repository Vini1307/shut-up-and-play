import type { Midi, Tuning, Voicing } from '../theory';

export type StrumDirection = 'down' | 'up';
export interface StrumEvent {
  midi: Midi;
  stringIndex: number;
  offsetMs: number;
}

export function voicingMidis(v: Voicing, t: Tuning): (Midi | null)[] {
  return v.frets.map((fret, i) => (fret === null || t.strings[i] === undefined ? null : t.strings[i]! + fret));
}

export function strumSchedule(
  midis: (Midi | null)[],
  direction: StrumDirection,
  spreadMs = 25,
): StrumEvent[] {
  const sounding = midis
    .map((midi, stringIndex) => ({ midi, stringIndex }))
    .filter((s): s is { midi: Midi; stringIndex: number } => s.midi !== null);
  if (direction === 'up') sounding.reverse();
  return sounding.map((s, k) => ({ ...s, offsetMs: k * spreadMs }));
}
