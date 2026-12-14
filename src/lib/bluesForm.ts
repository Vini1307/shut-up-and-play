import {
  ROOTS,
  chordSymbol,
  degreeToChord,
  formatDegree,
  parseKeySlug,
  preferredTonic,
  toPitchClass,
  type Mode,
  type SpelledNote,
} from '../theory';
import { writeProgressionState, type Bar } from './progressionState';
import { url } from './url';

export type BluesChords = 'setima' | 'power' | 'menor';
export type BluesEnding = 'turnaround' | 'resolve';

export interface BluesOptions {
  /** Slug da tônica (`mi`, `si-bemol`). */
  tonic: string;
  chords: BluesChords;
  quick: boolean;
  ending: BluesEnding;
}

export const DEFAULT_BLUES: BluesOptions = {
  tonic: 'mi',
  chords: 'setima',
  quick: false,
  ending: 'turnaround',
};

const BPM = 80;

/** Os 12 compassos de graus: I I I I | IV IV I I | V IV I V, com as variações das opções. */
export function bluesBars(o: BluesOptions): Bar[] {
  const minor = o.chords === 'menor';
  const power = o.chords === 'power';
  const I = minor ? 'i7' : power ? 'I5' : 'I7';
  const IV = minor ? 'iv7' : power ? 'IV5' : 'IV7';
  const V = minor ? 'V7' : power ? 'V5' : 'V7';
  const first = minor ? 'VI7' : V;
  const degrees = [
    I, o.quick ? IV : I, I, I,
    IV, IV, I, I,
    first, minor ? V : IV, I, o.ending === 'resolve' ? I : V,
  ];
  return degrees.map((d) => [d] as Bar);
}

export function bluesMode(o: BluesOptions): Mode {
  return o.chords === 'menor' ? 'menor' : 'maior';
}

/**
 * A tônica escrita como no resto do site (`preferredTonic`, como o KeyPicker e o montador): Lá♭ menor
 * vira Sol♯ menor (G♯m7 … E7 D♯7). Empate (Mi♭ menor: 6♭ contra 6♯) fica com a grafia do botão.
 */
export function bluesTonic(o: BluesOptions): SpelledNote {
  const slugNote = parseKeySlug(o.tonic) ?? parseKeySlug(DEFAULT_BLUES.tonic)!;
  return preferredTonic(toPitchClass(slugNote), bluesMode(o));
}

export interface BluesBarView {
  index: number;
  degree: string;
  degreeLabel: string;
  symbol: string;
}

export function bluesView(o: BluesOptions): BluesBarView[] {
  const tonic = bluesTonic(o);
  const mode = bluesMode(o);
  return bluesBars(o).map((bar, index) => {
    const degree = bar[0];
    const chord = degreeToChord(degree, tonic, mode);
    return {
      index,
      degree,
      degreeLabel: formatDegree(degree),
      symbol: chord ? chordSymbol(chord.root, chord.quality) : degree,
    };
  });
}

const CHORDS: readonly BluesChords[] = ['setima', 'power', 'menor'];

/** Lê `tom`, `acordes`, `quick` e `final`. Inválido ou desconhecido: cai no padrão e sai da URL. */
export function readBluesParams(search: string): { options: BluesOptions; canonicalSearch: string | null } {
  const params = new URLSearchParams(search);
  const rawTom = params.get('tom');
  const rawAcordes = params.get('acordes');
  const tonic = ROOTS.find((r) => r.slug === rawTom)?.slug ?? DEFAULT_BLUES.tonic;
  const chords = CHORDS.find((c) => c === rawAcordes) ?? DEFAULT_BLUES.chords;
  const options: BluesOptions = {
    tonic,
    chords,
    quick: params.get('quick') === '1',
    ending: params.get('final') === 'resolve' ? 'resolve' : 'turnaround',
  };
  const canonical = bluesSearch(options);
  const current = search === '?' ? '' : search;
  return { options, canonicalSearch: canonical === current ? null : canonical };
}

/** Query do estado, sem os padrões, na ordem `tom`, `acordes`, `quick`, `final`; `''` ou `?...`. */
export function bluesSearch(o: BluesOptions): string {
  const q = new URLSearchParams();
  if (o.tonic !== DEFAULT_BLUES.tonic) q.set('tom', o.tonic);
  if (o.chords !== DEFAULT_BLUES.chords) q.set('acordes', o.chords);
  if (o.quick) q.set('quick', '1');
  if (o.ending === 'resolve') q.set('final', 'resolve');
  const s = q.toString();
  return s ? `?${s}` : '';
}

/** Abre a forma no montador de progressões, no tom, no modo e a 80 BPM (ou `bpm`). */
export function bluesBuilderHref(o: BluesOptions, bpm = BPM): string {
  const tonic = bluesTonic(o);
  return url(
    `/campo-harmonico/${writeProgressionState({ tonic, mode: bluesMode(o), bars: bluesBars(o), bpm })}`,
  );
}

export const BLUES_SHUFFLE_HREF = url('/metronomo/?bpm=80&sub=2&swing=67');
