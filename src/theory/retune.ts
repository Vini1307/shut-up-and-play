import { midiToNote, notePt } from './notes';
import type { Tuning } from './tunings';

export interface RetuneStep {
  stringNumber: number; // 1 = mais aguda
  from: string | null; // null = corda que não existe na origem
  to: string; // '' = corda que não existe no destino
  semitones: number; // destino − origem em MIDI; 0 quando from é null
  action: 'manter' | 'afrouxar' | 'apertar' | 'extra';
  text: string;
}

/** 1 → 'meio tom', 2 → '1 tom', 3 → '1 tom e meio', 4 → '2 tons'… */
export function describeInterval(semitones: number): string {
  const n = Math.abs(semitones);
  const tones = Math.floor(n / 2);
  const half = n % 2 === 1;
  if (tones === 0) return 'meio tom';
  const base = `${tones} ${tones === 1 ? 'tom' : 'tons'}`;
  return half ? `${base} e meio` : base;
}

function noteName(midi: number, t: Tuning): string {
  return notePt(midiToNote(midi, t.spelling).note);
}

/** Passos da corda mais grave (maior número) até a 1. */
export function retuneSteps(from: Tuning, to: Tuning): RetuneStep[] {
  const steps: RetuneStep[] = [];
  if (from.strings.length > to.strings.length) {
    for (let n = from.strings.length; n > to.strings.length; n--) {
      steps.push({
        stringNumber: n,
        from: noteName(from.strings[from.strings.length - n]!, from),
        to: '',
        semitones: 0,
        action: 'extra',
        text: `Tire ou ignore a corda ${n}.`,
      });
    }
  }
  for (let n = to.strings.length; n >= 1; n--) {
    const target = to.strings[to.strings.length - n]!;
    const toName = noteName(target, to);
    const source = from.strings[from.strings.length - n];
    if (n > from.strings.length || source === undefined) {
      steps.push({
        stringNumber: n,
        from: null,
        to: toName,
        semitones: 0,
        action: 'extra',
        text: `Corda ${n} (extra): ${toName}.`,
      });
      continue;
    }
    const fromName = noteName(source, from);
    const semitones = target - source;
    if (semitones === 0) {
      steps.push({
        stringNumber: n,
        from: fromName,
        to: toName,
        semitones,
        action: 'manter',
        text: `Corda ${n}: fica em ${toName}.`,
      });
      continue;
    }
    const verb = semitones < 0 ? 'afrouxe' : 'aperte';
    steps.push({
      stringNumber: n,
      from: fromName,
      to: toName,
      semitones,
      action: semitones < 0 ? 'afrouxar' : 'apertar',
      text: `Corda ${n}: ${verb} ${describeInterval(semitones)}, de ${fromName} para ${toName}.`,
    });
  }
  return steps;
}
