import { voicingMidis } from '../../audio/schedule';
import type { Settings } from '../../stores/settings';
import { noteSymbol, toPitchClass, type SpelledNote, type Tuning, type Voicing } from '../../theory';
import type { FretboardMarker, FretboardProps } from '../fretboard/Fretboard';

/** Casas mostradas no diagrama vertical, no mínimo. */
const DIAGRAM_FRETS = 4;

function markerLabel(
  v: Voicing,
  s: number,
  midi: number,
  mode: Settings['labelMode'],
  notes: SpelledNote[],
): string | undefined {
  if (mode === 'dedos') {
    const f = v.fingers[s];
    return f ? String(f) : undefined; // solta (0) fica só o anel
  }
  if (mode === 'graus') return v.degrees[s] ?? undefined;
  const pc = midi % 12;
  const note = notes.find((n) => toPitchClass(n) === pc);
  return note ? noteSymbol(note) : undefined;
}

/** "Diagrama de Am: corda 6 não tocar, corda 5 solta, corda 4 casa 2 com o dedo 2, …" */
function describe(symbol: string, v: Voicing, n: number): string {
  const parts = v.frets.map((fret, s) => {
    const name = `corda ${n - s}`;
    if (fret === null) return `${name} não tocar`;
    if (fret === 0) return `${name} solta`;
    const finger = v.fingers[s];
    return finger ? `${name} casa ${fret} com o dedo ${finger}` : `${name} casa ${fret}`;
  });
  const barre = v.barre ? `; pestana na casa ${v.barre.fret}` : '';
  return `Diagrama de ${symbol}: ${parts.join(', ')}${barre}`;
}

/** Aviso de quando não há digitação do acorde na afinação (página de acorde e montador). */
export function noVoicingMessage(symbol: string, tuningName: string): string {
  return `Não achamos uma digitação confortável de ${symbol} em ${tuningName}.`;
}

/**
 * Props do `Fretboard` vertical para uma digitação (usado no cartão e no popover).
 * Afinação, orientação e canhoto ficam com quem chama.
 */
export function voicingDiagram(
  symbol: string,
  v: Voicing,
  tuning: Tuning,
  labelMode: Settings['labelMode'],
  notes: SpelledNote[],
): Pick<FretboardProps, 'frets' | 'markers' | 'muted' | 'barre' | 'ariaLabel'> {
  const midis = voicingMidis(v, tuning);
  const markers: FretboardMarker[] = v.frets.flatMap((fret, s) => {
    const midi = midis[s];
    if (fret === null || midi == null) return [];
    const label = markerLabel(v, s, midi, labelMode, notes);
    return [{ string: s, fret, isRoot: v.degrees[s] === '1', ...(label ? { label } : {}) }];
  });
  const highest = Math.max(0, ...v.frets.map((f) => f ?? 0));
  const from = v.baseFret;
  return {
    frets: { from, to: Math.max(from + DIAGRAM_FRETS - 1, highest) },
    markers,
    muted: v.frets.flatMap((f, s) => (f === null ? [s] : [])),
    ...(v.barre ? { barre: v.barre } : {}),
    ariaLabel: describe(symbol, v, tuning.strings.length),
  };
}
