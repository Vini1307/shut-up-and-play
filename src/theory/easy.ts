import { chordSymbol, parseChordSymbol, type ChordQualityId } from './chords';
import type { Mode } from './keys';
import { parseNote, toPitchClass, type SpelledNote } from './notes';
import { capoShapes, EASY_SHAPES, parseChordLine } from './transpose';

const SIMPLER: Partial<Record<ChordQualityId, ChordQualityId>> = {
  '7m': 'maior',
  add9: 'maior',
  sus2: 'maior',
  sus4: 'maior',
  aum: 'maior',
  '6': 'maior',
  '9': '7',
  m9: 'm7',
  '7m9': '7m',
  '13': '7',
  '7-sustenido-9': '7',
  m7: 'menor',
  m7b5: 'dim',
  dim7: 'dim',
};

export function simplifyQuality(q: ChordQualityId): ChordQualityId {
  return SIMPLER[q] ?? q;
}

const n = (letter: SpelledNote['letter']): SpelledNote => ({ letter, alt: 0 });
/**
 * Formas abertas (sem pestana) fora de EASY_SHAPES, com a digitação na afinação padrão
 * (grave → agudo). O teste confere que o generateVoicings acha cada uma sem pestana.
 */
export const OPEN_SHAPES: { root: SpelledNote; quality: ChordQualityId; frets: string }[] = [
  { root: n('C'), quality: '7m', frets: 'x32000' },
  { root: n('D'), quality: '7m', frets: 'xx0222' },
  { root: n('E'), quality: '7m', frets: '021100' },
  { root: n('F'), quality: '7m', frets: 'xx3210' },
  { root: n('G'), quality: '7m', frets: '320002' },
  { root: n('A'), quality: '7m', frets: 'x02120' },
  { root: n('C'), quality: 'sus2', frets: 'x30033' },
  { root: n('D'), quality: 'sus2', frets: 'xx0230' },
  { root: n('A'), quality: 'sus2', frets: 'x02200' },
  { root: n('D'), quality: 'sus4', frets: 'xx0233' },
  { root: n('E'), quality: 'sus4', frets: '022200' },
  { root: n('G'), quality: 'sus4', frets: '330013' },
  { root: n('A'), quality: 'sus4', frets: 'x02230' },
  { root: n('C'), quality: 'add9', frets: 'x32030' },
  { root: n('E'), quality: 'add9', frets: '022102' },
  { root: n('G'), quality: 'add9', frets: '320203' },
  { root: n('B'), quality: 'm7', frets: 'x20202' },
  { root: n('E'), quality: '9', frets: '020102' },
  { root: n('E'), quality: '7-sustenido-9', frets: '020103' },
  { root: n('E'), quality: '13', frets: '020120' },
  { root: n('A'), quality: '11', frets: 'x00000' },
  { root: n('C'), quality: '6', frets: 'x32210' },
  { root: n('G'), quality: '6', frets: '320000' },
  { root: n('E'), quality: '6', frets: '022120' },
  { root: n('E'), quality: 'm9', frets: '022032' },
  { root: n('C'), quality: '7m9', frets: 'x32430' },
  { root: n('A'), quality: '13', frets: 'x02022' },
];

function playable(c: { root: SpelledNote; quality: ChordQualityId }): boolean {
  const pc = toPitchClass(c.root);
  return [...EASY_SHAPES, ...OPEN_SHAPES].some((e) => e.quality === c.quality && toPitchClass(e.root) === pc);
}

/** Forma fácil (EASY_SHAPES) ou aberta (OPEN_SHAPES): sem pestana na afinação padrão. */
export function isEasyShape(symbol: string): boolean {
  const c = parseChordSymbol(symbol);
  return c !== null && playable(c);
}

export interface EasyVersion {
  capo: number;
  shapes: string[];
  original: string[];
  changed: boolean;
  easyCount: number;
}

/** `Bb` → B♭ maior; `F#m` → F♯ menor. */
function parseKey(key: string | undefined): { tonic: SpelledNote; mode: Mode } | undefined {
  if (!key) return undefined;
  const minor = key.endsWith('m');
  const tonic = parseNote(minor ? key.slice(0, -1) : key);
  return tonic ? { tonic, mode: minor ? 'menor' : 'maior' } : undefined;
}

type Chord = { root: SpelledNote; quality: ChordQualityId };

/**
 * Versão fácil: qualidades simples, sem baixo e com o capotraste que mais cabe nas formas
 * abertas. Um acorde que já é aberto nunca vira forma com pestana: se a forma simples não
 * é fácil, fica a qualidade original (Fmaj7 xx3210 não vira F).
 */
export function easyVersion(chords: string[], opts: { key?: string } = {}): EasyVersion | null {
  const key = parseKey(opts.key);
  const parsed = chords.flatMap((symbol) => {
    const t = parseChordLine(symbol.trim())[0];
    return t?.kind === 'chord' ? [{ symbol, ...t }] : [];
  });
  if (parsed.length === 0) return null;
  const original: Chord[] = parsed.map((c) => ({ root: c.root, quality: c.quality }));
  const simple: Chord[] = parsed.map((c) => ({ root: c.root, quality: simplifyQuality(c.quality) }));
  const wasEasy = parsed.map((c) => c.bass === null && playable(c));

  const atCapo = (capo: number) => {
    const s = capoShapes(simple, capo, 0, key);
    const o = capoShapes(original, capo, 0, key);
    const shapes = s.map((x, i) => (!playable(x) && playable(o[i]!) ? o[i]! : x));
    const ok = shapes.map(playable);
    return { capo, shapes, easy: ok.filter(Boolean).length, keepsEasy: wasEasy.every((w, i) => !w || ok[i]) };
  };
  const options = Array.from({ length: 8 }, (_, capo) => atCapo(capo)).filter((o) => o.keepsEasy);
  // o capo 0 sempre serve: ali a forma de um acorde aberto é ele mesmo ou a simples fácil
  const best = options.reduce((a, b) => (b.easy > a.easy ? b : a));
  const simplified = parsed.some((c, i) => c.bass !== null || c.quality !== best.shapes[i]!.quality);
  return {
    capo: best.capo,
    shapes: best.shapes.map((c) => chordSymbol(c.root, c.quality)),
    original: parsed.map((c) => c.symbol),
    changed: best.capo !== 0 || simplified,
    easyCount: best.easy,
  };
}
