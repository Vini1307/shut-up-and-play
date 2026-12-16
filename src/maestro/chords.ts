import type { ChordQualityId } from '../theory/chords';
import { chordSymbol } from '../theory/chords';
import { degreeToChord, diatonicChords, parseDegree, type Mode, type Step } from '../theory/keys';
import { toPitchClass, type SpelledNote } from '../theory/notes';

export interface GestureCue {
  degree: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  tilted: boolean;
  kind: 'triades' | 'tetrades';
}

export interface MaestroChord {
  symbol: string;
  root: SpelledNote;
  quality: ChordQualityId;
  /** Grau do acorde que soa, já com a inclinação (ex.: `III7`, `i`). */
  degree: string;
}

/** Inclinar troca a terça: maior vira menor e menor vira maior; diminuto e meio-diminuto ficam. */
const TILTED: Partial<Record<ChordQualityId, ChordQualityId>> = {
  maior: 'menor',
  menor: 'maior',
  '7m': 'm7',
  m7: '7',
  '7': 'm7',
};

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const SUFFIX: Partial<Record<ChordQualityId, string>> = {
  maior: '', menor: '', dim: 'o', '7': '7', '7m': '7M', m7: '7', m7b5: '7b5',
};

/** Escreve o grau no mesmo formato que `parseDegree` lê (maiúscula = terça maior). */
function degreeToken(step: Step, quality: ChordQualityId): string {
  const upper = quality === 'maior' || quality === '7' || quality === '7m';
  const roman = ROMAN[step - 1]!;
  return (upper ? roman : roman.toLowerCase()) + (SUFFIX[quality] ?? '');
}

export function gestureChord(
  g: { degree: GestureCue['degree']; tilted: boolean; kind: GestureCue['kind'] },
  tonic: SpelledNote,
  mode: Mode,
): MaestroChord {
  const base = diatonicChords(tonic, mode, g.kind)[g.degree - 1]!;
  const quality = (g.tilted && TILTED[base.quality]) || base.quality;
  return {
    symbol: chordSymbol(base.root, quality),
    root: base.root,
    quality,
    degree: quality === base.quality ? base.token : degreeToken(base.step, quality),
  };
}

const DEGREES = [1, 2, 3, 4, 5, 6, 7] as const;

/**
 * Inverso de `gestureChord`: o gesto que toca o acorde do grau `token`, achado pela altura da
 * raiz e pela qualidade (a reta é preferida). `null` = sem gesto, como o `bVII` em Dó maior.
 */
export function cueFor(token: string, tonic: SpelledNote, mode: Mode): GestureCue | null {
  const d = parseDegree(token);
  const target = degreeToChord(token, tonic, mode);
  if (!d || !target) return null;
  const pc = toPitchClass(target.root);
  for (const tilted of [false, true]) {
    for (const kind of ['triades', 'tetrades'] as const) {
      for (const degree of DEGREES) {
        const c = gestureChord({ degree, tilted, kind }, tonic, mode);
        if (c.quality === target.quality && toPitchClass(c.root) === pc) return { degree, tilted, kind };
      }
    }
  }
  return null;
}
