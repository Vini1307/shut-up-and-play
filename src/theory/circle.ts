import { chordSymbol } from './chords';
import { diatonicChords, formatDegree, keyAccidentalCount, preferredTonic, type Mode } from './keys';
import { toPitchClass, type Letter, type PitchClass, type SpelledNote } from './notes';
import { scaleNotes } from './scales';

export interface KeyRef {
  tonic: SpelledNote;
  mode: Mode;
}

const POSITIONS = 12;
const STEP_DEGREES = 360 / POSITIONS;
const MAX_ACCIDENTALS = 7;
/** Posição em que as duas grafias têm a mesma quantidade de acidentes (Fá♯/Sol♭, Ré♯m/Mi♭m). */
const ENHARMONIC_POSITION = 6;
const ENHARMONIC_LABELS: Record<Mode, string[]> = { maior: ['F♯', 'G♭'], menor: ['D♯m', 'E♭m'] };

/** Semitons da tônica menor até a tônica da relativa maior. */
const MINOR_TO_MAJOR = 3;
/** Uma quinta são 7 semitons; como 7 × 7 ≡ 1 (mód. 12), multiplicar por 7 vai e volta. */
const FIFTH = 7;

/** Posição no ciclo: 0 = Dó maior e Lá menor, e uma quinta a mais por passo no sentido horário. */
export function circlePosition({ tonic, mode }: KeyRef): number {
  const major = toPitchClass(tonic) + (mode === 'menor' ? MINOR_TO_MAJOR : 0);
  return (major * FIFTH) % POSITIONS;
}

export function keyAtPosition(position: number, mode: Mode): KeyRef {
  const pc = position * FIFTH + (mode === 'menor' ? POSITIONS - MINOR_TO_MAJOR : 0);
  return { tonic: preferredTonic((pc % POSITIONS) as PitchClass, mode), mode };
}

/** A relativa sai da própria escala (6º grau do maior, 3º do menor): mesma armadura, mesma grafia. */
export function relativeKey({ tonic, mode }: KeyRef): KeyRef {
  const scale = scaleNotes(tonic, mode);
  return mode === 'maior' ? { tonic: scale[5]!, mode: 'menor' } : { tonic: scale[2]!, mode: 'maior' };
}

const SHARP_ORDER: Letter[] = ['F', 'C', 'G', 'D', 'A', 'E', 'B'];

/** Notas alteradas do tom, na ordem da armadura (♯: Fá Dó Sol…; ♭: Si Mi Lá…). */
export function keySignature({ tonic, mode }: KeyRef): SpelledNote[] {
  // o sinal de `alt` inverte a ordem nos bemóis
  return scaleNotes(tonic, mode)
    .filter((n) => n.alt !== 0)
    .sort((a, b) => a.alt * SHARP_ORDER.indexOf(a.letter) - b.alt * SHARP_ORDER.indexOf(b.letter));
}

export interface CircleSector {
  position: number;
  mode: Mode;
  labels: string[];
  /** Grau no campo harmônico do tom escolhido, ou `null` fora dele. */
  degree: string | null;
  /** Raiz do acorde na grafia do tom escolhido, ou `null` fora do campo; pode diferir de `key.tonic`. */
  chordRoot: SpelledNote | null;
  /** Tom que o clique escolhe. */
  key: KeyRef;
}

/** Os 24 setores: 12 maiores e depois 12 menores, por posição. */
export function circleSectors(selected: KeyRef): CircleSector[] {
  // as seis tríades maiores e menores do campo são também tons do ciclo; a diminuta não
  const chords = diatonicChords(selected.tonic, selected.mode, 'triades').flatMap((c) =>
    c.quality === 'maior' || c.quality === 'menor'
      ? [{ key: { tonic: c.root, mode: c.quality }, degree: formatDegree(c.token) }]
      : [],
  );
  return (['maior', 'menor'] as const).flatMap((mode) =>
    Array.from({ length: POSITIONS }, (_, position): CircleSector => {
      const standard = keyAtPosition(position, mode);
      const chord = chords.find((c) => c.key.mode === mode && circlePosition(c.key) === position);
      if (chord) {
        const exists = keyAccidentalCount(chord.key.tonic, mode) <= MAX_ACCIDENTALS;
        return {
          position,
          mode,
          labels: [chordSymbol(chord.key.tonic, mode)],
          degree: chord.degree,
          chordRoot: chord.key.tonic,
          key: exists ? chord.key : standard,
        };
      }
      const labels =
        position === ENHARMONIC_POSITION ? ENHARMONIC_LABELS[mode] : [chordSymbol(standard.tonic, mode)];
      return { position, mode, labels, degree: null, chordRoot: null, key: standard };
    }),
  );
}

/** Ângulo que leva `position` ao topo, pelo caminho mais curto a partir de `current`. */
export function nextAngle(current: number, position: number): number {
  const turn = ((-STEP_DEGREES * position - current) % 360 + 540) % 360 - 180;
  return current + turn;
}
