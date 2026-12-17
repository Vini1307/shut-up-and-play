import type { TabStep } from '../tab';
import { getTuning, midiToNote, notePt, noteSymbol, scaleNotes, scaleTonic, toPitchClass } from '../theory';
import type { RiffOptions } from './generate';

/**
 * A tab em texto escreve as notas soltas na grafia da afinação, que pode não ser a da escala (dos
 * acordes, ela só diz as casas). Uma frase por nota com outra grafia: "Mi♭ como Ré♯".
 */
export function respelledNotes({ tonic, scale, tuning }: RiffOptions, steps: readonly TabStep[]): string[] {
  const written = new Set<number>(steps.filter((s) => s.midis.length === 1).map((s) => s.midis[0]! % 12));
  return scaleNotes(scaleTonic(tonic, scale), scale).flatMap((n) => {
    const other = midiToNote(toPitchClass(n), getTuning(tuning)!.spelling).note;
    return written.has(toPitchClass(n)) && noteSymbol(other) !== noteSymbol(n) ? [`${notePt(n)} como ${notePt(other)}`] : [];
  });
}
